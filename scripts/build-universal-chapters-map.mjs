#!/usr/bin/env node
/**
 * build-universal-chapters-map.mjs
 *
 * Phase 1 (Zero-breakage, read-only on chapter files):
 * Maps Class 11 & 12 Physics, Chemistry, Mathematics, and Biology chapters
 * across BSEB, CBSE, NEET, and JEE into a single unified catalog:
 *
 *   apps/php/data/_meta/universal_chapters_map.json
 *
 * Uses TWO reliable matching signals:
 *   1. Exact normalized English title match
 *   2. Shared Universal Question IDs (from standardize-question-ids.mjs)
 *      + title token overlap (Jaccard) for slight naming differences
 *
 * Never modifies or deletes any chapter JSON file.
 */
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "apps/php/data");
const OUT_PATH = path.join(DATA_DIR, "_meta/universal_chapters_map.json");

const CLASSES = ["class11", "class12"];
const SUBJECTS = [
  { slug: "physics", code: "PH", exams: ["BSEB", "CBSE", "NEET", "JEE"] },
  { slug: "chemistry", code: "CH", exams: ["BSEB", "CBSE", "NEET", "JEE"] },
  { slug: "mathematics", code: "MA", exams: ["BSEB", "CBSE", "JEE"] },
  { slug: "biology", code: "BI", exams: ["BSEB", "CBSE", "NEET"] },
];

function normTitle(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/\b(part|chapter|unit|ch)\s*[\divx]+\b/gi, " ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titleTokens(s) {
  const stop = new Set(["the", "and", "of", "in", "to", "a", "an", "for", "on", "with", "its", "their"]);
  return new Set(normTitle(s).split(" ").filter((w) => w.length >= 2 && !stop.has(w)));
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

function collectQIds(doc) {
  const set = new Set();
  for (const k of ["mcqs", "shortQuestions", "longQuestions", "expected2027"]) {
    if (Array.isArray(doc?.[k])) {
      for (const q of doc[k]) if (q?.id) set.add(String(q.id));
    }
  }
  return set;
}

function readChapterDir(dir, source) {
  if (!fs.existsSync(dir)) return [];
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^ch-?\d+\.json$/i.test(f))
    .sort((a, b) => {
      const na = Number((a.match(/\d+/) || [0])[0]);
      const nb = Number((b.match(/\d+/) || [0])[0]);
      return na - nb;
    });

  return files.map((f) => {
    const full = path.join(dir, f);
    const rel = path.relative(DATA_DIR, full).replace(/\\/g, "/");
    let doc = {};
    try { doc = JSON.parse(fs.readFileSync(full, "utf8")); } catch {}
    const chNum = Number(doc.id || doc.chapterId || (f.match(/\d+/) || [0])[0]) || 0;
    const titleEn = String(doc.titleEnglish || doc.chapterTitleEn || doc.title || "").trim();
    const titleHi = String(doc.titleHindi || doc.chapterTitle || "").trim();
    const qIds = collectQIds(doc);
    return {
      source,
      file: rel,
      chapterNumber: chNum,
      titleEn,
      titleHi,
      norm: normTitle(titleEn),
      tokens: titleTokens(titleEn),
      qIds,
      mcqCount: Array.isArray(doc.mcqs) ? doc.mcqs.length : 0,
      shortCount: Array.isArray(doc.shortQuestions) ? doc.shortQuestions.length : 0,
      longCount: Array.isArray(doc.longQuestions) ? doc.longQuestions.length : 0,
      hasNotesHi: Boolean(doc.fullNotesHtml && String(doc.fullNotesHtml).trim().length > 50),
      hasNotesEn: Boolean(doc.fullNotesHtmlEn && String(doc.fullNotesHtmlEn).trim().length > 50),
      unitId: doc.unitId || null,
      unitLabel: doc.unitLabel || null,
      unitLabelEn: doc.unitLabelEn || null,
    };
  });
}

function sharedCount(a, b) {
  let c = 0;
  for (const id of a) if (b.has(id)) c++;
  return c;
}

function makeSlug(title, fallbackNum) {
  const s = normTitle(title)
    .split(" ")
    .filter(Boolean)
    .slice(0, 4)
    .join("-")
    .toUpperCase()
    .slice(0, 28);
  return s || `CH${String(fallbackNum).padStart(2, "0")}`;
}

function summarize(ch) {
  if (!ch) return null;
  return {
    file: ch.file,
    chapterNumber: ch.chapterNumber,
    title: ch.titleHi || ch.titleEn,
    titleEn: ch.titleEn || ch.titleHi,
    unitId: ch.unitId,
    mcqCount: ch.mcqCount,
    shortCount: ch.shortCount,
    longCount: ch.longCount,
    hasNotesHi: ch.hasNotesHi,
    hasNotesEn: ch.hasNotesEn,
  };
}

function bestMatch(target, candidates, usedSet) {
  let best = null;
  let bestScore = 0;
  let bestReason = "";
  let bestShared = 0;

  for (const c of candidates) {
    if (usedSet.has(c.file)) continue;
    const sh = sharedCount(target.qIds, c.qIds);
    const jac = jaccard(target.tokens, c.tokens);
    let score = 0;
    let reason = "";
    if (target.norm && c.norm && target.norm === c.norm) {
      score = 100 + sh * 0.1;
      reason = "exact_title";
    } else if (sh >= 3) {
      score = 50 + sh;
      reason = "shared_universal_qids";
    } else if (jac >= 0.55) {
      score = 30 + jac * 20;
      reason = "title_similarity";
    }
    if (score > bestScore) {
      bestScore = score;
      best = c;
      bestReason = reason;
      bestShared = sh;
    }
  }
  return best ? { item: best, reason: bestReason, sharedQIds: bestShared } : null;
}

function main() {
  const entries = [];
  const summary = {
    totalUniversalChapters: 0,
    commonBsebCbse: 0,
    bsebOnly: 0,
    cbseOnly: 0,
    withNeet: 0,
    withJee: 0,
    byClassSubject: {},
  };

  for (const cls of CLASSES) {
    const clsNum = cls.replace("class", "");
    for (const sub of SUBJECTS) {
      const bsebList = readChapterDir(path.join(DATA_DIR, `notes_data/boards/bseb/${cls}/${sub.slug}`), "BSEB");
      const cbseList = readChapterDir(path.join(DATA_DIR, `notes_data/boards/cbse/${cls}/${sub.slug}`), "CBSE");
      const neetList = sub.exams.includes("NEET")
        ? readChapterDir(path.join(DATA_DIR, `pyq_data/competitive/neet/${sub.slug}/${cls}`), "NEET")
        : [];
      const jeeList = sub.exams.includes("JEE")
        ? readChapterDir(path.join(DATA_DIR, `pyq_data/competitive/jee/${sub.slug}/${cls}`), "JEE")
        : [];

      const usedCbse = new Set();
      const usedNeet = new Set();
      const usedJee = new Set();
      const bucketStats = { bseb: bsebList.length, cbse: cbseList.length, neet: neetList.length, jee: jeeList.length, common: 0, bsebOnly: 0, cbseOnly: 0, linkedNeet: 0, linkedJee: 0 };

      let seq = 0;
      for (const b of bsebList) {
        seq++;
        const cMatch = bestMatch(b, cbseList, usedCbse);
        if (cMatch) usedCbse.add(cMatch.item.file);
        const byChNum = (list, used) => {
          const hit = list.find((x) => !used.has(x.file) && x.chapterNumber === b.chapterNumber);
          return hit ? { item: hit, reason: "exact_chapter_number", sharedQIds: sharedCount(b.qIds, hit.qIds) } : null;
        };
        const nMatch = neetList.length
          ? bestMatch(b, neetList, usedNeet) ||
            (cMatch ? bestMatch(cMatch.item, neetList, usedNeet) : null) ||
            (neetList.length === bsebList.length ? byChNum(neetList, usedNeet) : null)
          : null;
        if (nMatch) usedNeet.add(nMatch.item.file);
        const jMatch = jeeList.length
          ? bestMatch(b, jeeList, usedJee) ||
            (cMatch ? bestMatch(cMatch.item, jeeList, usedJee) : null) ||
            (jeeList.length === bsebList.length ? byChNum(jeeList, usedJee) : null)
          : null;
        if (jMatch) usedJee.add(jMatch.item.file);

        // Fallback: if exact same chapter number matches when no CBSE/title match found for NEET/JEE (only when count close)
        const status = cMatch ? "common" : "bseb_only";
        if (cMatch) { summary.commonBsebCbse++; bucketStats.common++; }
        else { summary.bsebOnly++; bucketStats.bsebOnly++; }
        if (nMatch) { summary.withNeet++; bucketStats.linkedNeet++; }
        if (jMatch) { summary.withJee++; bucketStats.linkedJee++; }

        const exams = ["BSEB"];
        if (cMatch) exams.push("CBSE");
        if (nMatch) exams.push("NEET");
        if (jMatch) exams.push("JEE");

        entries.push({
          universalChapterId: `C${clsNum}-${sub.code}-${String(seq).padStart(2, "0")}-${makeSlug(b.titleEn, b.chapterNumber)}`,
          class: Number(clsNum),
          subject: sub.slug,
          subjectCode: sub.code,
          title: b.titleHi || b.titleEn,
          titleEn: b.titleEn || b.titleHi,
          rationalizationStatus: status,
          exams,
          matchMeta: {
            cbse: cMatch ? { method: cMatch.reason, sharedQIds: cMatch.sharedQIds } : null,
            neet: nMatch ? { method: nMatch.reason, sharedQIds: nMatch.sharedQIds } : null,
            jee: jMatch ? { method: jMatch.reason, sharedQIds: jMatch.sharedQIds } : null,
          },
          sources: {
            BSEB: summarize(b),
            CBSE: cMatch ? summarize(cMatch.item) : null,
            NEET: nMatch ? summarize(nMatch.item) : null,
            JEE: jMatch ? summarize(jMatch.item) : null,
          },
        });
      }

      // Add any CBSE-only chapters not matched to BSEB
      for (const c of cbseList) {
        if (usedCbse.has(c.file)) continue;
        seq++;
        const nMatch = neetList.length ? bestMatch(c, neetList, usedNeet) : null;
        if (nMatch) usedNeet.add(nMatch.item.file);
        const jMatch = jeeList.length ? bestMatch(c, jeeList, usedJee) : null;
        if (jMatch) usedJee.add(jMatch.item.file);

        summary.cbseOnly++;
        bucketStats.cbseOnly++;
        if (nMatch) { summary.withNeet++; bucketStats.linkedNeet++; }
        if (jMatch) { summary.withJee++; bucketStats.linkedJee++; }

        const exams = ["CBSE"];
        if (nMatch) exams.push("NEET");
        if (jMatch) exams.push("JEE");

        entries.push({
          universalChapterId: `C${clsNum}-${sub.code}-${String(seq).padStart(2, "0")}-${makeSlug(c.titleEn, c.chapterNumber)}`,
          class: Number(clsNum),
          subject: sub.slug,
          subjectCode: sub.code,
          title: c.titleHi || c.titleEn,
          titleEn: c.titleEn || c.titleHi,
          rationalizationStatus: "cbse_only",
          exams,
          matchMeta: {
            cbse: null,
            neet: nMatch ? { method: nMatch.reason, sharedQIds: nMatch.sharedQIds } : null,
            jee: jMatch ? { method: jMatch.reason, sharedQIds: jMatch.sharedQIds } : null,
          },
          sources: {
            BSEB: null,
            CBSE: summarize(c),
            NEET: nMatch ? summarize(nMatch.item) : null,
            JEE: jMatch ? summarize(jMatch.item) : null,
          },
        });
      }

      summary.byClassSubject[`${cls}/${sub.slug}`] = bucketStats;
    }
  }

  summary.totalUniversalChapters = entries.length;
  const output = {
    schemaVersion: "1.0.0",
    scope: { classes: [11, 12], subjects: ["physics", "chemistry", "mathematics", "biology"], exams: ["BSEB", "CBSE", "NEET", "JEE"] },
    updatedAt: new Date().toISOString(),
    summary,
    chapters: entries,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + "\n");

  console.log("=== UNIVERSAL CHAPTERS MAP (CLASS 11–12 PCM/PCB) ===");
  console.log(JSON.stringify(summary, null, 2));
  console.log("\n=== SAMPLE COMMON CHAPTERS ===");
  const samples = entries.filter((e) => e.rationalizationStatus === "common" && (e.sources.NEET || e.sources.JEE)).slice(0, 4);
  for (const s of samples) {
    console.log(
      `  ${s.universalChapterId} | exams=[${s.exams.join(",")}] | BSEB=Ch${s.sources.BSEB?.chapterNumber} CBSE=Ch${s.sources.CBSE?.chapterNumber}` +
      (s.sources.NEET ? ` NEET=Ch${s.sources.NEET.chapterNumber}(${s.matchMeta.neet.method}:${s.matchMeta.neet.sharedQIds})` : "") +
      (s.sources.JEE ? ` JEE=Ch${s.sources.JEE.chapterNumber}(${s.matchMeta.jee.method}:${s.matchMeta.jee.sharedQIds})` : "")
    );
  }
}

main();
