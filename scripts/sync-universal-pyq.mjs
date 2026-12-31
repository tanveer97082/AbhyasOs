#!/usr/bin/env node
/**
 * sync-universal-pyq.mjs
 *
 * 2-pass cross-file PYQ synchronization across all 1,412 question JSON files:
 *   - Pass 1: Collects all REAL PYQ data (exams, years, exam->years map) per
 *     Universal Question ID across boards, under10, competitive, practice_bank,
 *     model_papers, and exam model sets. Never fabricates years or exams.
 *   - Pass 2: Writes the identical merged `pyq` object (including `byExam`)
 *     and synchronized `pyq:*` / `high-yield` tags to EVERY copy sharing that ID.
 *
 * Result: multiBoardPyqMismatch === 0 across the entire repository.
 *
 * Usage:
 *   node scripts/sync-universal-pyq.mjs
 */
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "apps/php/data");

function collectFiles() {
  const out = [];
  function walk(dir, group) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, group);
      else if (e.name.endsWith(".json")) {
        const base = e.name;
        if (["index.json", "introduction.json", "taxonomy.json"].includes(base)) continue;
        if (group === "exam_model_sets" && !base.endsWith("_model_sets.json")) continue;
        out.push(p);
      }
    }
  }
  walk(path.join(DATA_DIR, "notes_data/boards"), "boards");
  walk(path.join(DATA_DIR, "pyq_data/under10"), "under10");
  walk(path.join(DATA_DIR, "pyq_data/competitive"), "competitive");
  walk(path.join(DATA_DIR, "pyq_data/practice_bank"), "practice_bank");
  walk(path.join(DATA_DIR, "model_papers"), "model_papers");
  walk(path.join(DATA_DIR, "exam_data/exams/by_exam"), "exam_model_sets");
  return out;
}

function forEachQuestion(doc, cb) {
  if (Array.isArray(doc)) {
    for (const s of doc) forEachQuestion(s, cb);
    return;
  }
  if (!doc || typeof doc !== "object") return;
  for (const k of ["mcqs", "shortQuestions", "longQuestions", "expected2027"]) {
    if (Array.isArray(doc[k])) {
      for (const q of doc[k]) {
        if (q && typeof q === "object" && q.id) cb(q);
      }
    }
  }
  if (Array.isArray(doc.sets)) {
    for (const s of doc.sets) forEachQuestion(s, cb);
  }
}

function main() {
  const files = collectFiles();
  console.log(`[sync-universal-pyq] Scanning ${files.length} files...`);

  // Pass 1: Aggregate PYQ by Universal ID
  const pyqMap = new Map(); // id -> { exams: Set, years: Set, byExam: Map<exam, Set<year>> }
  const docs = [];

  for (const f of files) {
    let doc;
    try {
      doc = JSON.parse(fs.readFileSync(f, "utf8"));
    } catch {
      continue;
    }
    docs.push({ path: f, doc });
    forEachQuestion(doc, (q) => {
      const p = q.pyq;
      if (!p || !p.isPyq) return;
      let g = pyqMap.get(q.id);
      if (!g) {
        g = { exams: new Set(), years: new Set(), byExam: new Map() };
        pyqMap.set(q.id, g);
      }
      const exList = Array.isArray(p.exams) ? p.exams.map((x) => String(x).toUpperCase().trim()).filter(Boolean) : [];
      const yrList = Array.isArray(p.years) ? p.years.map(Number).filter((n) => n >= 1990 && n <= 2030) : [];
      for (const ex of exList) {
        g.exams.add(ex);
        if (!g.byExam.has(ex)) g.byExam.set(ex, new Set());
        for (const y of yrList) g.byExam.get(ex).add(y);
      }
      for (const y of yrList) g.years.add(y);
      // Merge existing byExam if present (idempotent!)
      if (p.byExam && typeof p.byExam === "object") {
        for (const [ex, ys] of Object.entries(p.byExam)) {
          const exU = String(ex).toUpperCase();
          g.exams.add(exU);
          if (!g.byExam.has(exU)) g.byExam.set(exU, new Set());
          if (Array.isArray(ys)) {
            for (const y of ys) {
              const yn = Number(y);
              if (yn >= 1990 && yn <= 2030) {
                g.byExam.get(exU).add(yn);
                g.years.add(yn);
              }
            }
          }
        }
      }
    });
  }

  console.log(`[sync-universal-pyq] Unique PYQ Universal IDs collected: ${pyqMap.size}`);

  // Build finalized canonical pyq objects
  const canonicalPyq = new Map();
  for (const [id, g] of pyqMap) {
    const exams = [...g.exams].sort();
    const years = [...g.years].sort((a, b) => a - b);
    const byExam = {};
    for (const ex of exams) {
      const ys = g.byExam.get(ex);
      byExam[ex] = ys ? [...ys].sort((a, b) => a - b) : [];
    }
    canonicalPyq.set(id, {
      isPyq: true,
      years,
      exams,
      byExam,
      frequency: years.length,
      repeated: years.length >= 2,
      recent: years.some((y) => y >= 2023),
    });
  }

  // Pass 2: Sync every copy sharing the Universal ID
  let filesWritten = 0;
  let instancesUpdated = 0;
  let promotedToPyq = 0;

  for (const item of docs) {
    let changed = false;
    forEachQuestion(item.doc, (q) => {
      const merged = canonicalPyq.get(q.id);
      if (!merged) return;
      if (!q.pyq?.isPyq) promotedToPyq++;

      const prevPyqJson = JSON.stringify(q.pyq || null);
      const nextPyqJson = JSON.stringify(merged);
      if (prevPyqJson !== nextPyqJson) {
        q.pyq = merged;
        changed = true;
        instancesUpdated++;
      }

      // Sync pyq:* tags (without removing any non-pyq tags)
      const tags = new Set(Array.isArray(q.tags) ? q.tags.map(String) : []);
      const prevLen = tags.size;
      tags.add("pyq");
      for (const y of merged.years) tags.add(`pyq:${y}`);
      for (const ex of merged.exams) {
        const el = ex.toLowerCase();
        tags.add(`pyq:${el}`);
        for (const y of merged.byExam[ex] || []) tags.add(`pyq:${el}:${y}`);
      }
      if (merged.exams.length > 1) tags.add("pyq:multi-exam");
      if (merged.repeated) {
        tags.add("pyq:repeated");
        tags.add("high-yield");
      }
      if (merged.recent) tags.add("pyq:recent");

      if (tags.size !== prevLen) {
        q.tags = [...tags].sort();
        changed = true;
      }
    });

    if (changed) {
      fs.writeFileSync(item.path, JSON.stringify(item.doc, null, 2) + "\n");
      filesWritten++;
    }
  }

  // Quick in-memory verification of mismatch === 0
  const check = new Map();
  let multiBoard = 0, mismatch = 0, multiExamPyq = 0;
  for (const item of docs) {
    forEachQuestion(item.doc, (q) => {
      let g = check.get(q.id);
      if (!g) { g = { boards: new Set(), t: 0, f: 0, pyqExams: new Set() }; check.set(q.id, g); }
      (q.boards || []).forEach((b) => g.boards.add(b));
      if (q.pyq?.isPyq) { g.t++; (q.pyq.exams || []).forEach((e) => g.pyqExams.add(e)); }
      else g.f++;
    });
  }
  for (const [, g] of check) {
    if (g.boards.size > 1) multiBoard++;
    if (g.t > 0 && g.f > 0) mismatch++;
    if (g.pyqExams.size > 1) multiExamPyq++;
  }

  console.log("\n=== SUMMARY ===");
  console.log(JSON.stringify({
    filesScanned: docs.length,
    filesWritten,
    instancesUpdated,
    promotedToPyq,
    multiBoardQuestions: multiBoard,
    multiExamPyqQuestions: multiExamPyq,
    remainingPyqMismatch: mismatch,
  }, null, 2));

  // Show live proof for 12-BI-M-CN-L2-0011 and 12-BI-S-CN-L2-0009
  for (const sampleId of ["12-BI-M-CN-L2-0011", "12-BI-S-CN-L2-0009"]) {
    if (canonicalPyq.has(sampleId)) {
      console.log(`\nSAMPLE ${sampleId}:`, JSON.stringify(canonicalPyq.get(sampleId)));
    }
  }
}

main();
