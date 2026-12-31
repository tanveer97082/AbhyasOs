#!/usr/bin/env node
/**
 * enrich-question-tags-hierarchy.mjs
 *
 * Deterministically enriches all 1,412 question JSON files (114,438 instances)
 * with:
 *   1. `hierarchy`: chapter (+ unit), topic, subTopic, superSubTopic resolved
 *      from real chapter `ncertTopics` + `topic_taxonomy.json` (never fabricated).
 *   2. `pyq`: structured PYQ object parsed strictly from existing `year`/`source`/`tags`.
 *   3. `medium`: "bilingual" | "hi" | "en" | "ur" detected from real script content.
 *   4. `tags[]`: complete namespaced tag set covering class, board, exam,
 *      aligned exams, subject, medium, unit, chapter, topic/subtopic/supersubtopic,
 *      type, subtype, level, difficulty, marks, section, pyq years/exams,
 *      source, yield, Bloom skill, media flags, and workflow status.
 *   5. Writes `apps/php/data/_meta/tags_catalog_v3.json` with exact counts.
 *
 * Idempotent: running again produces the exact same tags and hierarchy.
 *
 * Usage:
 *   node scripts/enrich-question-tags-hierarchy.mjs --dry-run
 *   node scripts/enrich-question-tags-hierarchy.mjs --apply
 */
import fs from "node:fs";
import path from "node:path";

const APPLY = process.argv.includes("--apply");
const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "apps/php/data");
const TAX_PATH = path.join(ROOT, "apps/android/app/src/main/assets/notes_data/topic_taxonomy.json");
const SUBJ_IDX_PATH = path.join(ROOT, "apps/android/app/src/main/assets/notes_data/subjects_index.json");
const CATALOG_OUT = path.join(DATA_DIR, "_meta/tags_catalog_v3.json");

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

const SUBJ_SLUGS = {
  PH: "physics",
  CH: "chemistry",
  BI: "biology",
  MA: "mathematics",
  SC: "science",
  SS: "socialscience",
  HI: "hindi",
  EN: "english",
  SK: "sanskrit",
  UR: "urdu",
  HS: "history",
  PS: "politicalscience",
  EC: "economics",
  GE: "geography",
  PY: "psychology",
  SO: "sociology",
  AC: "accountancy",
  BS: "businessstudies",
  AR: "arithmetic",
  MT: "mental-ability",
  LH: "language-hindi",
  LE: "language-english",
  AB: "arabic",
  GK: "gk",
  QR: "quran",
  HD: "hadith",
  FQ: "fiqh",
  AQ: "aqeedah",
  AK: "akhlaq",
  SR: "seerah",
  IS: "islamic-studies",
};

const DEVANAGARI_RX = /[\u0900-\u097F]/;
const ARABIC_URDU_RX = /[\u0600-\u06FF]/;
const LATIN_WORD_RX = /[A-Za-z]{3,}/;
const FORMULA_RX = /[=+\-*/^√∫∑∆αβγθλμπΩσρ]|sin|cos|tan|log|mol|pH|CO₂|H₂O|O₂|\d+\s*(cm|m|kg|g|s|V|A|Ω|Hz|J|W|N|Pa|K|°C)\b/i;

const topicTaxonomy = fs.existsSync(TAX_PATH) ? JSON.parse(fs.readFileSync(TAX_PATH, "utf8")) : {};

// Build unit lookup from subjects_index.json for fallback
const unitLookup = new Map();
if (fs.existsSync(SUBJ_IDX_PATH)) {
  const sIdx = JSON.parse(fs.readFileSync(SUBJ_IDX_PATH, "utf8"));
  const arr = Array.isArray(sIdx) ? sIdx : sIdx.subjects || Object.values(sIdx);
  for (const s of arr) {
    const slug = String(s.i || "").toLowerCase();
    if (!Array.isArray(s.r)) continue;
    for (const u of s.r) {
      if (!Array.isArray(u)) continue;
      // r format varies: [id, label, ...]
      const uid = String(u[0] || "");
      const ulbl = String(u[1] || "");
      if (uid && ulbl) unitLookup.set(`${slug}|${uid}`, ulbl);
    }
  }
}

function collectFiles() {
  const out = [];
  function walk(dir, group) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, group);
      else if (e.name.endsWith(".json")) {
        const rel = path.relative(DATA_DIR, p).replace(/\\/g, "/");
        const base = e.name;
        if (["index.json", "introduction.json", "taxonomy.json"].includes(base)) continue;
        if (group === "exam_model_sets" && !base.endsWith("_model_sets.json")) continue;
        out.push({ path: p, rel, group });
      }
    }
  }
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
  return out;
}

function buildTopicMaps(doc, subjSlug, chNum) {
  const byCode = new Map();
  const byId = new Map();

  const reg = (node, depth, parent) => {
    if (!node || typeof node !== "object") return;
    const code = String(node.code || "").trim();
    const id = String(node.id || "").trim();
    const title = String(node.titleHi || node.titleHindi || node.title || node.titleEn || node.titleEnglish || "").trim();
    const titleEn = String(node.titleEn || node.titleEnglish || node.title || node.titleHi || node.titleHindi || "").trim();
    const entry = { code: code || null, id: id || null, title: title || null, titleEn: titleEn || null, depth, parent };
    if (code && !byCode.has(code)) byCode.set(code, entry);
    if (id && !byId.has(id)) byId.set(id, entry);
    if (Array.isArray(node.subTopics)) {
      for (const st of node.subTopics) reg(st, depth + 1, entry);
    }
    if (Array.isArray(node.superSubTopics)) {
      for (const sst of node.superSubTopics) reg(sst, depth + 2, entry);
    }
  };

  // Primary: chapter ncertTopics
  if (Array.isArray(doc?.ncertTopics)) {
    for (const t of doc.ncertTopics) reg(t, 1, null);
  }
  // Fallback: global topic_taxonomy.json
  const taxSub = topicTaxonomy?.[subjSlug]?.[String(chNum)];
  if (Array.isArray(taxSub)) {
    for (const t of taxSub) reg(t, 1, null);
  }
  return { byCode, byId };
}

function cleanNode(n) {
  if (!n) return null;
  const o = {};
  if (n.code) o.code = n.code;
  if (n.id) o.id = n.id;
  if (n.title) o.title = n.title;
  if (n.titleEn) o.titleEn = n.titleEn;
  return Object.keys(o).length ? o : null;
}

function resolveHierarchy(q, doc, setObj, fileInfo, topicMaps, subjSlug) {
  const m = q.idMeta || {};
  const clsCode = String(m.class || "MX");
  const clsNum = clsCode === "MX" ? null : Number(clsCode);
  const chNum = Number(q.chapterId || doc?.id || doc?.chapterId || setObj?.chapterId || 0) || null;
  const unitId = String(doc?.unitId || setObj?.unitId || "").trim() || null;
  const unitCode = unitId ? (unitId.match(/(\d+)/) ? "U" + unitId.match(/(\d+)/)[1].padStart(2, "0") : unitId.toUpperCase()) : null;
  const unitLabel = String(doc?.unitLabel || setObj?.unitLabel || unitLookup.get(`${subjSlug}|${unitId}`) || "").trim() || null;
  const unitLabelEn = String(doc?.unitLabelEn || setObj?.unitLabelEn || "").trim() || null;

  const chTitle = String(q.chapterTitle || doc?.titleHindi || setObj?.titleHi || doc?.title || "").trim() || null;
  const chTitleEn = String(q.chapterTitleEn || doc?.titleEnglish || setObj?.title || "").trim() || null;

  // Walk topic -> subTopic -> superSubTopic from real ncertTopics / topic_taxonomy / topicCode
  const tc = String(q.topicCode || "").trim();
  const tid = String(q.topicId || "").trim();
  const stid = String(q.subTopicId || "").trim();

  let topicNode = null;
  let subTopicNode = null;
  let superSubTopicNode = null;

  const matchedSub = stid ? topicMaps.byId.get(stid) : null;
  const matchedTopicById = tid ? topicMaps.byId.get(tid) : null;
  const matchedByCode = tc ? topicMaps.byCode.get(tc) : null;

  // Resolve chain bottom-up when available (prefer exact topicCode match first)
  const deepest = matchedByCode || matchedSub || matchedTopicById;
  if (deepest) {
    const chain = [];
    let cur = deepest;
    let guard = 0;
    while (cur && guard++ < 5) {
      chain.unshift(cur);
      cur = cur.parent;
    }
    if (chain[0]) topicNode = chain[0];
    if (chain[1]) subTopicNode = chain[1];
    if (chain[2]) superSubTopicNode = chain[2];
  }

  // If topicCode has 3+ dot segments (e.g. "1.1.1" or "1.1.1.2"), ensure code-based slots are filled cleanly
  if (tc) {
    const segs = tc.split(".").filter(Boolean);
    if (!topicNode && segs.length >= 2) {
      const tCode = segs.slice(0, 2).join(".");
      topicNode = topicMaps.byCode.get(tCode) || { code: tCode, id: tid || null, title: null, titleEn: null };
    }
    if (!subTopicNode && segs.length >= 3) {
      const sCode = segs.slice(0, 3).join(".");
      if (!topicNode?.code || sCode.startsWith(topicNode.code + ".")) {
        subTopicNode = topicMaps.byCode.get(sCode) || { code: sCode, id: stid || null, title: null, titleEn: null };
      }
    }
    if (!superSubTopicNode && segs.length >= 4) {
      const ssCode = segs.slice(0, 4).join(".");
      if (subTopicNode?.code && ssCode.startsWith(subTopicNode.code + ".")) {
        superSubTopicNode = topicMaps.byCode.get(ssCode) || { code: ssCode, id: null, title: null, titleEn: null };
      }
    }
  }
  // Sanity guard: never keep mismatched child/parent codes
  if (subTopicNode?.code && topicNode?.code && !subTopicNode.code.startsWith(topicNode.code + ".")) {
    subTopicNode = null;
  }
  if (superSubTopicNode?.code && subTopicNode?.code && !superSubTopicNode.code.startsWith(subTopicNode.code + ".")) {
    superSubTopicNode = null;
  }

  // Also capture topic-level fallback from matchedTopicById when subTopic came from elsewhere
  if (!topicNode && matchedTopicById) topicNode = matchedTopicById;
  if (!subTopicNode && matchedSub && matchedSub !== topicNode) subTopicNode = matchedSub;

  const h = {};
  if (clsNum !== null) h.class = clsNum;
  if (unitId || unitLabel || unitLabelEn) {
    h.unit = {};
    if (unitId) h.unit.id = unitId;
    if (unitCode) h.unit.code = unitCode;
    if (unitLabel) h.unit.title = unitLabel;
    if (unitLabelEn) h.unit.titleEn = unitLabelEn;
  }
  if (chNum || chTitle || chTitleEn) {
    h.chapter = {};
    if (chNum) {
      h.chapter.id = chNum;
      h.chapter.code = "CH" + String(chNum).padStart(2, "0");
    }
    if (chTitle) h.chapter.title = chTitle;
    if (chTitleEn) h.chapter.titleEn = chTitleEn;
  }
  const tC = cleanNode(topicNode);
  const sC = cleanNode(subTopicNode);
  const ssC = cleanNode(superSubTopicNode);
  if (tC) h.topic = tC;
  if (sC) h.subTopic = sC;
  if (ssC) h.superSubTopic = ssC;
  return h;
}

function parsePyq(q, existingTags, fileGroup) {
  const raw = q.year != null ? String(q.year).trim() : "";
  const src = String(q.source || "").toLowerCase();
  const hasPyqTag = existingTags.some((t) => t === "pyq" || t.startsWith("pyq:"));
  const examMatches = [...raw.matchAll(/\b(BSEB|CBSE|NEET|JEE(?:\s*MAIN|\s*ADV)?|JNVST|NTSE|AMU|JMI|CUET|NDA|OLYMPIAD)\b/gi)].map((m) =>
    m[1].toUpperCase().replace(/\s+/g, "-")
  );
  const yearMatches = [...raw.matchAll(/\b(199\d|20[0-2]\d)\b/g)].map((m) => Number(m[1]));
  const years = [...new Set(yearMatches)].sort((a, b) => a - b);
  const exams = [...new Set(examMatches)].sort();
  const isCompPyq = fileGroup === "comp_neet" || fileGroup === "comp_jee" || fileGroup === "comp_olympiad" || fileGroup === "under10_jnvst";
  const isPyq =
    src === "pyq" ||
    src.includes("pyq") ||
    hasPyqTag ||
    exams.length > 0 ||
    (isCompPyq && years.length > 0);

  if (isPyq && exams.length === 0) {
    if (fileGroup === "comp_neet") exams.push("NEET");
    else if (fileGroup === "comp_jee") exams.push("JEE");
    else if (fileGroup === "under10_jnvst") exams.push("JNVST");
    else if (fileGroup === "comp_olympiad") exams.push("OLYMPIAD_NTSE");
    else if (q.board && String(q.board).toUpperCase() !== "ALL") exams.push(String(q.board).toUpperCase());
  }

  return {
    isPyq,
    years,
    exams,
    frequency: years.length,
    repeated: years.length >= 2,
    recent: years.some((y) => y >= 2023),
  };
}

function detectMedium(q) {
  const hiField = String(q.question || q.q || q.hint || "");
  const enField = String(q.questionEn || q.qEn || q.hintEn || "");
  const hasHi = DEVANAGARI_RX.test(hiField);
  const hasUr = ARABIC_URDU_RX.test(hiField);
  const hasEn = enField.trim().length > 0 && LATIN_WORD_RX.test(enField);
  const hiLooksLatin = !hasHi && !hasUr && LATIN_WORD_RX.test(hiField);

  if (hasUr && hasEn) return "ur-en";
  if (hasUr) return "ur";
  if (hasHi && hasEn) return "bilingual";
  if (hasHi) return "hi";
  if (hasEn || hiLooksLatin) return "en";
  return "hi";
}

function detectAlignedExams(clsCode, subjSlug) {
  const aligned = [];
  const cls = clsCode === "MX" ? 0 : Number(clsCode);
  if (cls >= 11 && ["biology", "physics", "chemistry"].includes(subjSlug)) aligned.push("exam:neet-aligned");
  if (cls >= 11 && ["physics", "chemistry", "mathematics"].includes(subjSlug)) aligned.push("exam:jee-aligned");
  if (cls === 12 && !["arabic", "quran", "hadith", "fiqh", "aqeedah", "akhlaq", "seerah", "islamic-studies"].includes(subjSlug)) {
    aligned.push("exam:cuet-aligned");
  }
  if (cls >= 6 && cls <= 10 && ["science", "mathematics", "physics", "chemistry", "biology"].includes(subjSlug)) {
    aligned.push("exam:olympiad-aligned");
  }
  if ((cls === 9 || cls === 10) && ["science", "mathematics", "socialscience", "physics", "chemistry", "biology", "history", "geography", "economics", "politicalscience"].includes(subjSlug)) {
    aligned.push("exam:ntse-aligned");
  }
  if (cls >= 6 && cls <= 9 && ["mathematics", "science", "hindi", "english", "arithmetic", "mental-ability", "language-hindi", "language-english"].includes(subjSlug)) {
    aligned.push("exam:jnvst-aligned");
  }
  return aligned;
}

function detectSkills(q, subtypeCode, levelCode) {
  const skills = new Set();
  const text = [q.questionEn, q.question, q.hintEn, q.hint].filter(Boolean).join(" ");
  if (subtypeCode === "DF") skills.add("skill:definition");
  if (subtypeCode === "CN") skills.add("skill:concept");
  if (subtypeCode === "NU") { skills.add("skill:numerical"); skills.add("skill:application"); }
  if (subtypeCode === "DV") { skills.add("skill:derivation"); skills.add("skill:reasoning"); }
  if (subtypeCode === "DG") skills.add("skill:diagram-visual");
  if (subtypeCode === "AR") { skills.add("skill:assertion-reason"); skills.add("skill:reasoning"); }
  if (subtypeCode === "CB") { skills.add("skill:case-analysis"); skills.add("skill:application"); }
  if (subtypeCode === "ST") skills.add("skill:reasoning");
  if (levelCode === "L1") skills.add("skill:recall");
  if (levelCode === "L3" || levelCode === "L4") skills.add("skill:hots");
  if (/differentiate|difference between|compare|अंतर|तुलना/i.test(text)) skills.add("skill:comparison");
  if (FORMULA_RX.test(text)) skills.add("skill:formula");
  if (skills.size === 0) skills.add("skill:recall");
  return [...skills];
}

function buildTags(q, h, pyq, medium, fileGroup, subjSlug) {
  const m = q.idMeta || {};
  const clsCode = String(m.class || "MX");
  const typeCode = String(m.type || "M");
  const subtypeCode = String(m.subtype || "CN");
  const levelCode = String(m.level || "L2");

  const existing = Array.isArray(q.tags) ? q.tags.map((t) => String(t).trim()).filter(Boolean) : [];
  const tags = new Set(existing);

  // Class, subject, medium
  tags.add(clsCode === "MX" ? "class:multi" : `class:${clsCode}`);
  if (subjSlug) tags.add(`subject:${subjSlug}`);
  tags.add(`medium:${medium}`);

  // Boards & Exams
  const boards = Array.isArray(q.boards) && q.boards.length ? q.boards : q.board ? [String(q.board)] : [];
  boards.forEach((b) => {
    const bl = String(b).toLowerCase();
    if (bl) tags.add(`board:${bl}`);
  });
  if (boards.length > 1) tags.add("multi-board");

  const exams = Array.isArray(q.exams) ? q.exams : [];
  exams.forEach((ex) => {
    const el = String(ex).toLowerCase();
    if (el) tags.add(`exam:${el}`);
  });
  if (exams.length > 1) tags.add("multi-exam");
  detectAlignedExams(clsCode, subjSlug).forEach((t) => tags.add(t));

  // Hierarchy tags
  if (h.unit?.code) tags.add(`unit:${h.unit.code.toLowerCase()}`);
  if (h.chapter?.code) tags.add(`chapter:${h.chapter.code.toLowerCase()}`);
  if (h.topic?.code) tags.add(`topic:${h.topic.code}`);
  if (h.subTopic?.code) tags.add(`subtopic:${h.subTopic.code}`);
  if (h.superSubTopic?.code) tags.add(`supersubtopic:${h.superSubTopic.code}`);

  // Format, subtype, level, difficulty, marks, section
  tags.add(`type:${TYPE_NAMES[typeCode] || "mcq"}`);
  tags.add(`subtype:${SUBTYPE_NAMES[subtypeCode] || "concept"}`);
  tags.add(`level:${levelCode.toLowerCase()}`);
  if (q.difficulty) tags.add(`diff:${String(q.difficulty).toLowerCase().replace(/\s+/g, "-")}`);
  const marks = Number(q.marks || (typeCode === "M" ? 1 : typeCode === "S" ? 2 : typeCode === "L" ? 5 : 0));
  if (marks > 0) {
    tags.add(`marks:${marks}`);
    tags.add(marks === 1 || typeCode === "M" ? "section:objective" : "section:subjective");
  }

  // PYQ tags (strictly real!)
  if (pyq.isPyq) {
    tags.add("pyq");
    pyq.years.forEach((y) => tags.add(`pyq:${y}`));
    pyq.exams.forEach((ex) => tags.add(`pyq:${ex.toLowerCase()}`));
    if (pyq.repeated) {
      tags.add("pyq:repeated");
      tags.add("high-yield");
    }
    if (pyq.recent) tags.add("pyq:recent");
  }

  // Source tags
  const srcRaw = String(q.source || "").toLowerCase().trim();
  if (srcRaw) tags.add(`source:${srcRaw.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`);
  if (fileGroup.startsWith("model_papers")) tags.add("source:model-paper");
  if (fileGroup === "practice_bank") tags.add("source:practice-bank");
  if (fileGroup === "exam_model_sets") tags.add("source:exam-model-set");

  // Yield flags
  if (typeCode === "E") tags.add("expected-2027");
  if (existing.includes("vvi") || String(q.difficulty || "").toLowerCase() === "vvi") tags.add("vvi");

  // Cognitive / Skill tags
  detectSkills(q, subtypeCode, levelCode).forEach((t) => tags.add(t));

  // Content / Media flags
  if (q.explanation || q.explanationEn) tags.add("has:explanation");
  if (q.hint || q.hintEn) tags.add("has:hint");
  if (Array.isArray(q.options) && q.options.length >= 2) tags.add("has:options");
  if (Array.isArray(q.answerPoints) && q.answerPoints.length > 0) tags.add("has:answer-points");
  if (Array.isArray(q.variants) && q.variants.length > 0) tags.add("has:variants");
  if (FORMULA_RX.test([q.question, q.questionEn, q.explanation, q.explanationEn].filter(Boolean).join(" "))) {
    tags.add("has:formula");
  }
  if (subtypeCode === "DG" || /<svg|<img/i.test(String(q.question || "") + String(q.explanation || ""))) {
    tags.add("has:diagram");
  }

  // Workflow status
  if (![...tags].some((t) => t.startsWith("status:"))) tags.add("status:live");

  return [...tags].sort();
}

function main() {
  const files = collectFiles();
  console.log(`[enrich-question-tags-hierarchy] Mode: ${APPLY ? "APPLY" : "DRY-RUN"} | Files: ${files.length}`);

  const tagCounts = new Map();
  const mediumCounts = {};
  let totalQ = 0;
  let withUnit = 0, withChapter = 0, withTopic = 0, withSubTopic = 0, withSuperSubTopic = 0;
  let pyqCount = 0, repeatedPyq = 0, totalTagAssignments = 0;
  let filesWritten = 0, parseErrors = 0;
  let sampleEnriched = null;

  const processArray = (container, key, doc, setObj, fileInfo, topicMaps, subjSlug) => {
    const arr = container?.[key];
    if (!Array.isArray(arr)) return false;
    let changed = false;
    for (const q of arr) {
      if (!q || typeof q !== "object") continue;
      totalQ++;
      const h = resolveHierarchy(q, doc, setObj, fileInfo, topicMaps, subjSlug);
      const existingTags = Array.isArray(q.tags) ? q.tags.map(String) : [];
      const pyq = parsePyq(q, existingTags, fileInfo.group);
      const medium = detectMedium(q);
      const newTags = buildTags(q, h, pyq, medium, fileInfo.group, subjSlug);

      if (h.unit) withUnit++;
      if (h.chapter) withChapter++;
      if (h.topic) withTopic++;
      if (h.subTopic) withSubTopic++;
      if (h.superSubTopic) withSuperSubTopic++;
      if (pyq.isPyq) pyqCount++;
      if (pyq.repeated) repeatedPyq++;
      mediumCounts[medium] = (mediumCounts[medium] || 0) + 1;
      totalTagAssignments += newTags.length;
      for (const tg of newTags) tagCounts.set(tg, (tagCounts.get(tg) || 0) + 1);

      if (!sampleEnriched && h.superSubTopic && pyq.isPyq && pyq.years.length >= 2) {
        sampleEnriched = { id: q.id, medium, hierarchy: h, pyq, tags: newTags };
      }

      if (APPLY) {
        if (JSON.stringify(q.hierarchy || null) !== JSON.stringify(h)) { q.hierarchy = h; changed = true; }
        if (JSON.stringify(q.pyq || null) !== JSON.stringify(pyq)) { q.pyq = pyq; changed = true; }
        if (q.medium !== medium) { q.medium = medium; changed = true; }
        if (JSON.stringify(q.tags || []) !== JSON.stringify(newTags)) { q.tags = newTags; changed = true; }
      }
    }
    return changed;
  };

  for (const f of files) {
    let doc;
    try { doc = JSON.parse(fs.readFileSync(f.path, "utf8")); } catch (err) {
      parseErrors++;
      console.error("PARSE ERROR:", f.rel, err.message);
      continue;
    }

    let changed = false;
    const processDocObj = (obj, setObj) => {
      const firstQ =
        (Array.isArray(obj?.mcqs) && obj.mcqs[0]) ||
        (Array.isArray(obj?.shortQuestions) && obj.shortQuestions[0]) ||
        (Array.isArray(obj?.longQuestions) && obj.longQuestions[0]) ||
        (Array.isArray(obj?.expected2027) && obj.expected2027[0]) ||
        null;
      const subjCode = firstQ?.idMeta?.subject || "";
      const subjSlug = SUBJ_SLUGS[subjCode] || String(obj?.subjectId || setObj?.subjectId || "").toLowerCase();
      const chNum = Number(firstQ?.chapterId || obj?.id || obj?.chapterId || setObj?.chapterId || 0) || 0;
      const topicMaps = buildTopicMaps(doc, subjSlug, chNum);

      for (const k of ["mcqs", "shortQuestions", "longQuestions", "expected2027"]) {
        if (processArray(obj, k, doc, setObj, f, topicMaps, subjSlug)) changed = true;
      }
    };

    if (Array.isArray(doc)) {
      for (const s of doc) processDocObj(s, s);
    } else {
      processDocObj(doc, null);
      if (Array.isArray(doc?.sets)) {
        for (const s of doc.sets) processDocObj(s, s);
      }
    }

    if (APPLY && changed) {
      fs.writeFileSync(f.path, JSON.stringify(doc, null, 2) + "\n");
      filesWritten++;
    }
  }

  // Group tag catalog by namespace
  const byGroup = {};
  for (const [tag, cnt] of [...tagCounts.entries()].sort((a, b) => b[1] - a[1])) {
    const grp = tag.includes(":") ? tag.split(":")[0] : "general";
    if (!byGroup[grp]) byGroup[grp] = { distinct: 0, totalAssignments: 0, top: [] };
    byGroup[grp].distinct++;
    byGroup[grp].totalAssignments += cnt;
    if (byGroup[grp].top.length < 20) byGroup[grp].top.push([tag, cnt]);
  }

  if (APPLY) {
    const catalog = {
      schemaVersion: "3.1.0",
      updatedAt: new Date().toISOString(),
      totals: {
        files: files.length,
        questions: totalQ,
        distinctTags: tagCounts.size,
        totalTagAssignments,
        avgTagsPerQuestion: Number((totalTagAssignments / Math.max(1, totalQ)).toFixed(2)),
        withUnit,
        withChapter,
        withTopic,
        withSubTopic,
        withSuperSubTopic,
        pyqCount,
        repeatedPyq,
        mediumCounts,
      },
      groups: byGroup,
    };
    fs.writeFileSync(CATALOG_OUT, JSON.stringify(catalog, null, 2) + "\n");
  }

  console.log("\n=== SUMMARY ===");
  console.log(JSON.stringify({
    files: files.length,
    filesWritten,
    parseErrors,
    totalQ,
    distinctTags: tagCounts.size,
    avgTagsPerQuestion: Number((totalTagAssignments / Math.max(1, totalQ)).toFixed(2)),
    hierarchyCoverage: { withUnit, withChapter, withTopic, withSubTopic, withSuperSubTopic },
    pyq: { pyqCount, repeatedPyq },
    mediumCounts,
    tagGroups: Object.fromEntries(Object.entries(byGroup).map(([k, v]) => [k, v.distinct])),
  }, null, 2));
  console.log("\n=== SAMPLE ENRICHED QUESTION (4-LEVEL + PYQ + TAGS) ===");
  console.log(JSON.stringify(sampleEnriched, null, 2));
}

main();
