#!/usr/bin/env node
/**
 * standardize-question-ids.mjs
 *
 * Assigns a permanent, cross-board Universal 6-part Question ID to every
 * question across boards, under10 (foundation + jnvst), competitive (neet,
 * jee, olympiad_ntse), and practice_bank:
 *
 *   {CLASS}-{SUBJ}-{TYPE}-{SUBTYPE}-{LEVEL}-{SEQ}
 *   Example: 12-BI-M-CN-L2-0142
 *
 * - NO board/chapter/unit inside the ID -> shared questions across BSEB, CBSE,
 *   NEET, JEE, and Practice Bank receive the EXACT SAME universal ID.
 * - Preserves old IDs in `legacyId` + `legacyIds[]`.
 * - Adds `boards[]`, `exams[]`, `placements[]`, `idMeta`, and clean tags
 *   (`board:*`, `exam:*`, `type:*`, `subtype:*`, `level:*`).
 * - Idempotent: running again keeps already-assigned valid Universal IDs.
 *
 * Usage:
 *   node scripts/standardize-question-ids.mjs --dry-run
 *   node scripts/standardize-question-ids.mjs --apply
 */
import fs from "node:fs";
import path from "node:path";

const APPLY = process.argv.includes("--apply");
const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "apps/php/data");
const REGISTRY_PATH = path.join(DATA_DIR, "_meta/question_id_registry.json");

const UNIVERSAL_ID_RX = /^(0[6-9]|1[0-2]|MX)-([A-Z]{2})-([MSLE])-([A-Z]{2})-(L[1-4])-(\d{4,})$/;

const SUBJ_CODES = {
  physics: "PH",
  chemistry: "CH",
  biology: "BI",
  mathematics: "MA",
  maths: "MA",
  math: "MA",
  science: "SC",
  socialscience: "SS",
  "social-science": "SS",
  hindi: "HI",
  english: "EN",
  sanskrit: "SK",
  urdu: "UR",
  history: "HS",
  politicalscience: "PS",
  "political-science": "PS",
  economics: "EC",
  geography: "GE",
  psychology: "PY",
  sociology: "SO",
  accountancy: "AC",
  businessstudies: "BS",
  "business-studies": "BS",
  arithmetic: "AR",
  "mental-ability": "MT",
  mentalability: "MT",
  "language-hindi": "LH",
  "language-english": "LE",
  arabic: "AB",
  gk: "GK",
  quran: "QR",
  hadith: "HD",
  fiqh: "FQ",
  aqeedah: "AQ",
  akhlaq: "AK",
  seerah: "SR",
  "islamic-studies": "IS",
  islamicstudies: "IS",
};

const TYPE_CODES = {
  mcqs: "M",
  shortQuestions: "S",
  longQuestions: "L",
  expected2027: "E",
};

const TYPE_NAMES = { M: "mcq", S: "short", L: "long", E: "expected2027" };
const SUBTYPE_NAMES = {
  CN: "concept",
  DF: "definition",
  AR: "assertion-reason",
  CB: "case-based",
  ST: "statement",
  NU: "numerical",
  DV: "derivation",
  DG: "diagram",
  EP: "explanation",
  EX: "exemplar",
  MF: "match",
  FB: "fill-blank",
  TF: "true-false",
};

function normSubjSlug(raw) {
  let s = String(raw || "")
    .toLowerCase()
    .replace(/\.json$/i, "")
    .replace(/(bseb|cb)\d*$/i, "")
    .replace(/\d+$/g, "")
    .trim();
  return SUBJ_CODES[s] ? s : s.replace(/[^a-z-]/g, "");
}

function getSubjCode(raw) {
  const slug = normSubjSlug(raw);
  return SUBJ_CODES[slug] || "GN";
}

function getClassCode(raw) {
  const m = String(raw || "").match(/(\d{1,2})/);
  if (!m) return "MX";
  const n = Number(m[1]);
  if (n >= 6 && n <= 12) return String(n).padStart(2, "0");
  return "MX";
}

function detectSubtype(q, listKey) {
  const qt = String(q.questionType || q.type || "").toLowerCase();
  const tags = Array.isArray(q.tags) ? q.tags.map((t) => String(t).toLowerCase()) : [];
  const src = String(q.source || "").toLowerCase();
  const text = [q.questionEn, q.question, q.hintEn, q.hint].filter(Boolean).join(" ");

  if (qt.includes("assertion") || tags.includes("assertion-reason")) return "AR";
  if (qt.includes("case") || tags.includes("case-based") || tags.includes("case-study")) return "CB";
  if (qt.includes("statement") || tags.includes("statement")) return "ST";
  if (qt.includes("match") || tags.includes("match")) return "MF";
  if (qt.includes("fill") || tags.includes("fill-blank")) return "FB";
  if (qt.includes("true") || tags.includes("true-false")) return "TF";
  if (qt.includes("numerical") || tags.includes("numerical")) return "NU";
  if (tags.includes("derivation") || /\bderive\b|व्युत्पन्न|व्यंजक/i.test(text)) return "DV";
  if (tags.includes("diagram") || /\bdraw\b.*diagram|नामांकित चित्र/i.test(text)) return "DG";
  if (src.includes("exemplar") || tags.includes("ncert-exemplar")) return "EX";
  if (tags.includes("definition") || /define\b|परिभाषा|किसे कहते हैं/i.test(text)) return "DF";
  if (tags.includes("explanation") || (listKey === "longQuestions" && /explain|वर्णन|व्याख्या/i.test(text))) return "EP";
  return "CN";
}

function isTemplateStem(t) {
  return (
    t.length < 24 ||
    /^(explain concept \d+ of chapter|describe topic \d+|long question \d+|short question \d+|foundation question \d+|sample question \d+|question \d+|mcq \d+|अध्याय \d+ की अवधारणा \d+|महत्वपूर्ण प्रश्न \d+|दीर्घ उत्तरीय प्रश्न \d+|लघु उत्तरीय प्रश्न \d+)/i.test(t) ||
    /\bmodel set \d+ question \d+\b/i.test(t) ||
    /\bchapter \d+\b.*\b(concept|topic|point|briefly|question|mcq)\s*\d*\b/i.test(t)
  );
}

function isTemplateOpts(opts) {
  if (!Array.isArray(opts) || opts.length < 2) return true;
  const fake = opts.filter((o) => /^(option|विकल्प)\s+[a-d1-4]\b/i.test(String(o || "").trim())).length;
  return fake >= 2;
}

function makeFingerprint(q, listKey, subj, typeCode, ctx, idx) {
  const qText = normText(q.questionEn || q.qEn || q.question || q.q || "");
  if (isTemplateStem(qText)) {
    return `UNIQUE|${ctx.rel}|${listKey}|${idx}`;
  }
  if (typeCode === "M") {
    const rawOpts = q.optionsEn || q.options || [];
    if (isTemplateOpts(rawOpts)) return `UNIQUE|${ctx.rel}|${listKey}|${idx}`;
    const opts = rawOpts
      .slice(0, 4)
      .map((o) => normText(o))
      .filter(Boolean)
      .sort()
      .slice(0, 2)
      .join("|");
    if (opts.length < 3) return `UNIQUE|${ctx.rel}|${listKey}|${idx}`;
    return `${subj}|${typeCode}|${qText}|${opts}`;
  }
  const ans0 = Array.isArray(q.answerPointsEn || q.answerPoints)
    ? normText((q.answerPointsEn || q.answerPoints)[0] || "")
    : normText(q.hintEn || q.hint || "");
  if (qText.length < 30 || ans0.length < 15) {
    return `UNIQUE|${ctx.rel}|${listKey}|${idx}`;
  }
  return `${subj}|${typeCode}|${qText}|${ans0.slice(0, 80)}`;
}

function detectLevel(q, ctx) {
  const lv = String(q.level || "").toUpperCase().trim();
  if (/^L[1-4]$/.test(lv)) return lv;
  const lay = Number(q.layer);
  if (lay >= 1 && lay <= 4) return "L" + lay;
  const diff = String(q.difficulty || "").toLowerCase();
  if (ctx.exam.startsWith("JEE") || ctx.exam === "NEET") {
    if (diff === "easy") return "L2";
    if (diff === "hard" || diff === "entrance") return "L4";
    return "L3";
  }
  if (diff === "entrance" || diff === "competitive") return "L4";
  if (diff === "hard" || diff === "hots" || diff === "exemplar") return "L3";
  if (diff === "easy" || diff === "foundation") return "L1";
  return "L2";
}

function normText(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .trim();
}

function parsePyqYears(val) {
  if (!val) return [];
  if (Array.isArray(val)) {
    return [...new Set(val.map((x) => Number(x)).filter((n) => n >= 1990 && n <= 2030))].sort((a, b) => a - b);
  }
  const s = String(val);
  const matches = s.match(/\b(199\d|20[0-3]\d)\b/g);
  if (!matches) return [];
  return [...new Set(matches.map(Number))].sort((a, b) => a - b);
}

function collectFiles() {
  const out = [];
  function walk(dir, group) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, group);
      else if (e.name.endsWith(".json")) out.push({ path: p, rel: path.relative(DATA_DIR, p).replace(/\\/g, "/"), group });
    }
  }
  // Canonical priority order so BSEB primary IDs stay stable and CBSE/others merge into them
  walk(path.join(DATA_DIR, "notes_data/boards/bseb"), "boards_bseb");
  walk(path.join(DATA_DIR, "notes_data/boards/cbse"), "boards_cbse");
  walk(path.join(DATA_DIR, "pyq_data/under10/foundation"), "under10_foundation");
  walk(path.join(DATA_DIR, "pyq_data/under10/jnvst"), "under10_jnvst");
  walk(path.join(DATA_DIR, "pyq_data/competitive/neet"), "comp_neet");
  walk(path.join(DATA_DIR, "pyq_data/competitive/jee"), "comp_jee");
  walk(path.join(DATA_DIR, "pyq_data/competitive/olympiad_ntse"), "comp_olympiad");
  walk(path.join(DATA_DIR, "pyq_data/practice_bank"), "practice_bank");
  walk(path.join(DATA_DIR, "model_papers/bseb"), "model_papers_bseb");
  walk(path.join(DATA_DIR, "model_papers/cbse"), "model_papers_cbse");
  walk(path.join(DATA_DIR, "exam_data/exams/by_exam"), "exam_model_sets");
  return out.filter((f) => {
    const base = path.basename(f.rel);
    if (["index.json", "introduction.json", "taxonomy.json"].includes(base)) return false;
    if (f.group === "exam_model_sets") return base.endsWith("_model_sets.json");
    return true;
  });
}

function inferContext(rel, doc, setObj) {
  const parts = rel.split("/");
  const base = path.basename(rel, ".json");
  let board = "ALL";
  let exam = "ALL";
  let cls = doc?.classId || setObj?.classId || "";
  let subj = doc?.subjectId || setObj?.subjectId || "";
  let ch = Number(doc?.id || doc?.chapterId || setObj?.chapterId || 0) || 0;

  if (rel.startsWith("notes_data/boards/")) {
    board = (parts[2] || "bseb").toUpperCase();
    cls = parts[3] || cls;
    subj = parts[4] || subj;
    const cm = base.match(/ch(\d+)/i);
    if (cm) ch = Number(cm[1]);
    exam = `${board}-${getClassCode(cls)}`;
  } else if (rel.startsWith("pyq_data/under10/foundation/")) {
    board = "ALL";
    exam = "FOUNDATION";
    if (parts[3]?.startsWith("class")) {
      cls = parts[3];
      subj = parts[4] || subj;
      const cm = base.match(/ch(\d+)/i);
      if (cm) ch = Number(cm[1]);
    }
  } else if (rel.startsWith("pyq_data/under10/jnvst/")) {
    board = "ALL";
    exam = "JNVST";
    if (parts[3]?.startsWith("class")) {
      cls = parts[3];
      subj = parts[4] || subj;
      const cm = base.match(/ch(\d+)/i);
      if (cm) ch = Number(cm[1]);
    }
  } else if (rel.startsWith("pyq_data/competitive/neet/")) {
    board = "ALL";
    exam = "NEET";
    subj = parts[3] || subj;
    cls = parts[4] || cls;
    const cm = base.match(/ch(\d+)/i);
    if (cm) ch = Number(cm[1]);
  } else if (rel.startsWith("pyq_data/competitive/jee/")) {
    board = "ALL";
    exam = "JEE";
    subj = parts[3] || subj;
    cls = parts[4] || cls;
    const cm = base.match(/ch(\d+)/i);
    if (cm) ch = Number(cm[1]);
  } else if (rel.startsWith("pyq_data/competitive/olympiad_ntse/")) {
    board = "ALL";
    exam = "OLYMPIAD_NTSE";
    subj = parts[3] && !parts[3].endsWith(".json") ? parts[3] : subj;
    const cm = base.match(/ch(\d+)/i);
    if (cm) ch = Number(cm[1]);
  } else if (rel.startsWith("pyq_data/practice_bank/")) {
    const isCbse = /cb\d*$/i.test(base);
    board = isCbse ? "CBSE" : "BSEB";
    const cm = base.match(/(\d{1,2})$/);
    cls = cm ? `class${cm[1]}` : "class12";
    subj = normSubjSlug(base);
    exam = `${board}-${getClassCode(cls)}`;
  } else if (rel.startsWith("model_papers/")) {
    board = (parts[1] || setObj?.board || "bseb").toUpperCase();
    const cm = base.match(/(\d{1,2})$/);
    cls = setObj?.classId || (cm ? `class${cm[1]}` : "class12");
    subj = setObj?.subjectId || normSubjSlug(base);
    exam = `${board}-${getClassCode(cls)}`;
  } else if (rel.startsWith("exam_data/exams/by_exam/")) {
    const exSlug = base.replace(/_model_sets$/i, "");
    board = "ALL";
    exam = String(setObj?.exam || exSlug).toUpperCase().replace(/[^A-Z0-9]+/g, "_");
    const cm = exSlug.match(/class(\d{1,2})/i);
    cls = setObj?.classId || (cm ? `class${cm[1]}` : "");
    subj = setObj?.subjectId || subj;
  }

  const classCode = getClassCode(cls);
  const subjCode = getSubjCode(subj);
  return { board, exam, classCode, subjCode, subjRaw: normSubjSlug(subj), ch, rel };
}

function iterQuestionArrays(doc, ctxBase) {
  const refs = [];
  const pushArr = (container, key, ctx) => {
    const arr = container?.[key];
    if (!Array.isArray(arr)) return;
    for (let i = 0; i < arr.length; i++) {
      const q = arr[i];
      if (!q || typeof q !== "object") continue;
      refs.push({ q, listKey: key, idx: i, ctx });
    }
  };
  for (const key of ["mcqs", "shortQuestions", "longQuestions", "expected2027"]) {
    pushArr(doc, key, ctxBase);
  }
  if (Array.isArray(doc)) {
    for (const s of doc) {
      if (!s || typeof s !== "object") continue;
      const sCtx = inferContext(ctxBase.rel, s, s);
      for (const key of ["mcqs", "shortQuestions", "longQuestions", "expected2027"]) {
        pushArr(s, key, sCtx);
      }
    }
    return refs;
  }
  if (Array.isArray(doc?.sets)) {
    for (const s of doc.sets) {
      if (!s || typeof s !== "object") continue;
      const sCtx = inferContext(ctxBase.rel, doc, s);
      for (const key of ["mcqs", "shortQuestions", "longQuestions", "expected2027"]) {
        pushArr(s, key, sCtx);
      }
    }
  }
  return refs;
}

function main() {
  const files = collectFiles();
  console.log(`[standardize-question-ids] Mode: ${APPLY ? "APPLY" : "DRY-RUN"} | Files: ${files.length}`);

  const loaded = [];
  let parseErrors = 0;
  for (const f of files) {
    let doc;
    try {
      doc = JSON.parse(fs.readFileSync(f.path, "utf8"));
    } catch (err) {
      parseErrors++;
      console.error("  PARSE ERROR:", f.rel, err.message);
      continue;
    }
    const ctxBase = inferContext(f.rel, doc, null);
    const refs = iterQuestionArrays(doc, ctxBase);
    if (refs.length > 0) loaded.push({ ...f, doc, refs });
  }

  // Pass 1: Build canonical ID groups with cross-board/bank deduplication
  const groups = new Map(); // fp -> group
  const counters = new Map(); // "CLASS-SUBJ-TYPE" -> maxSeq
  const usedIds = new Set();
  const stats = {
    filesWithQuestions: loaded.length,
    parseErrors,
    totalInstances: 0,
    uniqueUniversalIds: 0,
    crossBoardOrBankMerged: 0,
    preservedExistingUniversal: 0,
    missingLegacyId: 0,
    byType: {},
    byClass: {},
    byLevel: {},
    bySubtype: {},
  };

  const reserveSeq = (bucket, existingSeq) => {
    const cur = counters.get(bucket) || 0;
    if (existingSeq && existingSeq > cur) counters.set(bucket, existingSeq);
  };

  // Pre-seed counters from any existing Universal IDs (for idempotency)
  for (const item of loaded) {
    for (const ref of item.refs) {
      const m = String(ref.q.id || "").match(UNIVERSAL_ID_RX);
      if (m) {
        const bucket = `${m[1]}-${m[2]}-${m[3]}`;
        reserveSeq(bucket, Number(m[6]));
      }
    }
  }

  const nextId = (classCode, subjCode, typeCode, subtypeCode, levelCode) => {
    const bucket = `${classCode}-${subjCode}-${typeCode}`;
    let seq = (counters.get(bucket) || 0) + 1;
    let id;
    do {
      const seqStr = String(seq).padStart(4, "0");
      id = `${classCode}-${subjCode}-${typeCode}-${subtypeCode}-${levelCode}-${seqStr}`;
      seq++;
    } while (usedIds.has(id));
    counters.set(bucket, seq - 1);
    usedIds.add(id);
    return { id, seq: seq - 1 };
  };

  // Pre-detect any remaining template fingerprints that repeat in >2 chapters of the same board+class
  const fpChapters = new Map();
  for (const item of loaded) {
    for (const ref of item.refs) {
      const { q, listKey, ctx, idx } = ref;
      const typeCode = TYPE_CODES[listKey];
      const cls = ctx.classCode !== "MX" ? ctx.classCode : getClassCode(q.class || q.classId);
      const subj = ctx.subjCode !== "GN" ? ctx.subjCode : getSubjCode(q.subject || q.subjectId);
      const fp = makeFingerprint(q, listKey, subj, typeCode, ctx, idx);
      ref._rawFp = fp;
      if (!fp.startsWith("UNIQUE|") && ctx.board !== "ALL" && ctx.ch > 0) {
        const key = `${fp}||${ctx.board}-${cls}`;
        let set = fpChapters.get(key);
        if (!set) { set = new Set(); fpChapters.set(key, set); }
        set.add(ctx.ch);
      }
    }
  }
  const bannedFps = new Set();
  for (const [k, chSet] of fpChapters) {
    if (chSet.size > 2) bannedFps.add(k.split("||")[0]);
  }

  for (const item of loaded) {
    for (const ref of item.refs) {
      const { q, listKey, ctx } = ref;
      stats.totalInstances++;
      const typeCode = TYPE_CODES[listKey];
      const cls = ctx.classCode !== "MX" ? ctx.classCode : getClassCode(q.class || q.classId);
      const subj = ctx.subjCode !== "GN" ? ctx.subjCode : getSubjCode(q.subject || q.subjectId);
      const subtypeCode = detectSubtype(q, listKey);
      const levelCode = detectLevel(q, ctx);

      const rawOldId = String(q.legacyId || q.id || "").trim();
      if (!rawOldId) stats.missingLegacyId++;

      // Fingerprint excludes board/class/chapter so genuine BSEB + CBSE + Practice + NEET duplicates merge,
      // while ignoring placeholder/template stems and >2-chapter repeats inside same board+class!
      const fp = bannedFps.has(ref._rawFp)
        ? `UNIQUE|${ctx.rel}|${listKey}|${ref.idx}`
        : ref._rawFp;

      let grp = groups.get(fp);
      if (!grp) {
        const curIdStr = String(q.id || "").trim();
        let assigned;
        let seqNum;
        if (UNIVERSAL_ID_RX.test(curIdStr) && !usedIds.has(curIdStr)) {
          assigned = curIdStr;
          seqNum = Number(curIdStr.match(UNIVERSAL_ID_RX)[6]);
          usedIds.add(assigned);
          stats.preservedExistingUniversal++;
        } else {
          const gen = nextId(cls, subj, typeCode, subtypeCode, levelCode);
          assigned = gen.id;
          seqNum = gen.seq;
        }
        grp = {
          id: assigned,
          classCode: cls,
          subjCode: subj,
          typeCode,
          subtypeCode,
          levelCode,
          seq: seqNum,
          boards: new Set(),
          exams: new Set(),
          legacyIds: new Set(),
          placements: new Map(),
          pyqYears: new Set(),
          count: 0,
        };
        groups.set(fp, grp);
        stats.uniqueUniversalIds++;
        stats.byType[typeCode] = (stats.byType[typeCode] || 0) + 1;
        stats.byClass[cls] = (stats.byClass[cls] || 0) + 1;
        stats.byLevel[levelCode] = (stats.byLevel[levelCode] || 0) + 1;
        stats.bySubtype[subtypeCode] = (stats.bySubtype[subtypeCode] || 0) + 1;
      } else {
        stats.crossBoardOrBankMerged++;
      }

      grp.count++;
      const qBoard = String(q.board || ctx.board || "ALL").toUpperCase();
      if (qBoard && qBoard !== "ALL") grp.boards.add(qBoard);
      else if (ctx.board && ctx.board !== "ALL") grp.boards.add(ctx.board);
      if (ctx.exam && ctx.exam !== "ALL") grp.exams.add(ctx.exam);
      if (Array.isArray(q.boards)) q.boards.forEach((b) => b && grp.boards.add(String(b).toUpperCase()));
      if (Array.isArray(q.exams)) q.exams.forEach((ex) => ex && grp.exams.add(String(ex).toUpperCase()));

      if (rawOldId && !UNIVERSAL_ID_RX.test(rawOldId)) grp.legacyIds.add(rawOldId);
      if (Array.isArray(q.legacyIds)) q.legacyIds.forEach((lid) => lid && grp.legacyIds.add(String(lid)));

      const qCh = Number(q.chapterId || ctx.ch || 0) || 0;
      const pKey = `${qBoard}|${cls}|${ctx.subjRaw || subj}|${qCh}`;
      if (!grp.placements.has(pKey)) {
        grp.placements.set(pKey, {
          board: qBoard,
          class: cls === "MX" ? null : Number(cls),
          subject: ctx.subjRaw || subj.toLowerCase(),
          chapter: qCh || null,
          topicCode: q.topicCode || null,
        });
      }
      parsePyqYears(q.year).forEach((y) => grp.pyqYears.add(y));
      ref._grp = grp;
      ref._rawOldId = rawOldId;
    }
  }

  // Pass 2: Apply cleanly to objects
  let filesWritten = 0;
  let sampleShared = [];
  let maxPlacements = 0;
  let worstMerged = null;
  for (const [, g] of groups) {
    if (g.placements.size > maxPlacements) {
      maxPlacements = g.placements.size;
      worstMerged = { id: g.id, placements: g.placements.size, count: g.count, legacyIds: [...g.legacyIds].slice(0, 6) };
    }
  }
  for (const [, g] of groups) {
    if (sampleShared.length < 5 && g.boards.size > 1 && g.typeCode === "M" && g.placements.size >= 2 && g.placements.size <= 4) {
      sampleShared.push({
        id: g.id,
        legacyIds: [...g.legacyIds].slice(0, 8),
        boards: [...g.boards].sort(),
        exams: [...g.exams].sort(),
        placements: [...g.placements.values()].slice(0, 8),
      });
    }
  }

  if (APPLY) {
    for (const item of loaded) {
      let changed = false;
      for (const ref of item.refs) {
        const { q, _grp: g, _rawOldId } = ref;
        const boardsArr = [...g.boards].sort();
        const examsArr = [...g.exams].sort();
        const legacyArr = [...g.legacyIds].sort().slice(0, 12);
        const placementsArr = [...g.placements.values()].slice(0, 8);
        const existingTags = Array.isArray(q.tags) ? q.tags.map(String) : [];
        const tagSet = new Set(existingTags);
        boardsArr.forEach((b) => tagSet.add(`board:${b.toLowerCase()}`));
        examsArr.forEach((ex) => tagSet.add(`exam:${ex.toLowerCase()}`));
        tagSet.add(`type:${TYPE_NAMES[g.typeCode]}`);
        tagSet.add(`subtype:${SUBTYPE_NAMES[g.subtypeCode]}`);
        tagSet.add(`level:${g.levelCode.toLowerCase()}`);
        const newTags = [...tagSet];

        const nextMeta = {
          class: g.classCode,
          subject: g.subjCode,
          type: g.typeCode,
          subtype: g.subtypeCode,
          level: g.levelCode,
          seq: g.seq,
        };

        if (q.id !== g.id) {
          q.id = g.id;
          changed = true;
        }
        if (_rawOldId && !UNIVERSAL_ID_RX.test(_rawOldId) && q.legacyId !== _rawOldId) {
          q.legacyId = _rawOldId;
          changed = true;
        }
        if (legacyArr.length > 0 && JSON.stringify(q.legacyIds || []) !== JSON.stringify(legacyArr)) {
          q.legacyIds = legacyArr;
          changed = true;
        }
        if (boardsArr.length > 0 && JSON.stringify(q.boards || []) !== JSON.stringify(boardsArr)) {
          q.boards = boardsArr;
          changed = true;
        }
        if (examsArr.length > 0 && JSON.stringify(q.exams || []) !== JSON.stringify(examsArr)) {
          q.exams = examsArr;
          changed = true;
        }
        if (placementsArr.length > 0 && JSON.stringify(q.placements || []) !== JSON.stringify(placementsArr)) {
          q.placements = placementsArr;
          changed = true;
        }
        if (JSON.stringify(q.idMeta || null) !== JSON.stringify(nextMeta)) {
          q.idMeta = nextMeta;
          changed = true;
        }
        if (JSON.stringify(q.tags || []) !== JSON.stringify(newTags)) {
          q.tags = newTags;
          changed = true;
        }
      }
      if (changed) {
        fs.writeFileSync(item.path, JSON.stringify(item.doc, null, 2) + "\n");
        filesWritten++;
      }
    }

    const registry = {
      schemaVersion: "3.0.0",
      format: "{CLASS}-{SUBJ}-{TYPE}-{SUBTYPE}-{LEVEL}-{SEQ}",
      example: "12-BI-M-CN-L2-0142",
      updatedAt: new Date().toISOString(),
      codes: {
        subjects: SUBJ_CODES,
        types: TYPE_NAMES,
        subtypes: SUBTYPE_NAMES,
        levels: { L1: "Foundation / Easy", L2: "Board Standard / Medium", L3: "HOTS / Exemplar / Hard", L4: "Entrance (NEET / JEE)" },
      },
      stats,
      nextSeqByBucket: Object.fromEntries(
        [...counters.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => [k, v + 1])
      ),
    };
    fs.writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2) + "\n");
  }

  console.log("\n=== SUMMARY ===");
  console.log(JSON.stringify({ ...stats, maxPlacements, worstMerged, filesWritten }, null, 2));
  console.log("\n=== SAMPLE CROSS-BOARD MERGED IDs ===");
  console.log(JSON.stringify(sampleShared, null, 2));
}

main();
