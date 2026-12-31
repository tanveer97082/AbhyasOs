#!/usr/bin/env node
/**
 * build-universal-topic-recall-index.mjs
 *
 * Builds the unified Class 11–12 PCM/PCB Topic / SubTopic / SuperSubTopic
 * Recall & Fast-Revision Index across BSEB, CBSE, NEET, and JEE:
 *
 *   apps/php/data/_meta/universal_topic_recall_index.json
 *
 * - Uses `universal_chapters_map.json` (116 universal chapters).
 * - Deduplicates questions by Universal Question ID across all 4 sources.
 * - Groups unique QIDs under canonical `topic -> subTopic -> superSubTopic`
 *   broken down by level (`L1`, `L2`, `L3`, `L4`) + `pyq` so reading ANY
 *   topic immediately unlocks all-level active recall & fast revision.
 * - Read-only on chapter JSONs (zero destructive edits).
 */
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "apps/php/data");
const MAP_PATH = path.join(DATA_DIR, "_meta/universal_chapters_map.json");
const TAX_PATH = path.join(process.cwd(), "apps/android/app/src/main/assets/notes_data/topic_taxonomy.json");
const OUT_PATH = path.join(DATA_DIR, "_meta/universal_topic_recall_index.json");

const mapDoc = JSON.parse(fs.readFileSync(MAP_PATH, "utf8"));
const taxonomy = fs.existsSync(TAX_PATH) ? JSON.parse(fs.readFileSync(TAX_PATH, "utf8")) : {};

function readJsonSafe(rel) {
  if (!rel) return null;
  const full = path.join(DATA_DIR, rel);
  if (!fs.existsSync(full)) return null;
  try { return JSON.parse(fs.readFileSync(full, "utf8")); } catch { return null; }
}

function emptyStats() {
  return { total: 0, L1: 0, L2: 0, L3: 0, L4: 0, pyq: 0, mcq: 0, short: 0, long: 0, qids: [] };
}

function bump(bucket, q) {
  const id = String(q.id || "");
  if (!id) return;
  if (bucket._seen.has(id)) return;
  bucket._seen.add(id);
  bucket.total++;
  const m = q.idMeta || {};
  const lv = String(m.level || "L2").toUpperCase();
  if (lv === "L1" || lv === "L2" || lv === "L3" || lv === "L4") bucket[lv]++;
  if (q.pyq?.isPyq) bucket.pyq++;
  const tp = String(m.type || "M");
  if (tp === "M") bucket.mcq++;
  else if (tp === "S") bucket.short++;
  else if (tp === "L") bucket.long++;
  // Cap inline sample QIDs per node? Keep all unique QIDs cleanly (small strings!)
  bucket.qids.push(id);
}

function stripSeen(bucket) {
  const { _seen, ...rest } = bucket;
  return rest;
}

function newNode(code, title, titleEn) {
  return {
    code,
    title: title || titleEn || code,
    titleEn: titleEn || title || code,
    stats: Object.assign(emptyStats(), { _seen: new Set() }),
    children: new Map(),
  };
}

function main() {
  const indexChapters = [];
  const totals = {
    universalChapters: 0,
    uniqueQuestions: 0,
    topics: 0,
    subTopics: 0,
    superSubTopics: 0,
    byLevel: { L1: 0, L2: 0, L3: 0, L4: 0 },
    pyqQuestions: 0,
    multiLevelTopics: 0,
  };
  const globalSeen = new Set();

  for (const ch of mapDoc.chapters || []) {
    const bsebDoc = readJsonSafe(ch.sources?.BSEB?.file);
    const cbseDoc = readJsonSafe(ch.sources?.CBSE?.file);
    const neetDoc = readJsonSafe(ch.sources?.NEET?.file);
    const jeeDoc = readJsonSafe(ch.sources?.JEE?.file);

    const masterDoc = bsebDoc || cbseDoc;
    const chNum = ch.sources?.BSEB?.chapterNumber || ch.sources?.CBSE?.chapterNumber || 0;
    const topicMap = new Map(); // topicCode (e.g. "1.1") -> node

    const ensureTopic = (code, title, titleEn) => {
      let n = topicMap.get(code);
      if (!n) {
        n = newNode(code, title, titleEn);
        topicMap.set(code, n);
      } else {
        if ((!n.title || n.title === code) && title) n.title = title;
        if ((!n.titleEn || n.titleEn === code) && titleEn) n.titleEn = titleEn;
      }
      return n;
    };

    const ensureChild = (parent, code, title, titleEn) => {
      let n = parent.children.get(code);
      if (!n) {
        n = newNode(code, title, titleEn);
        parent.children.set(code, n);
      } else {
        if ((!n.title || n.title === code) && title) n.title = title;
        if ((!n.titleEn || n.titleEn === code) && titleEn) n.titleEn = titleEn;
      }
      return n;
    };

    // Seed canonical topic tree from master ncertTopics + global topic_taxonomy.json
    const seedList = (arr) => {
      if (!Array.isArray(arr)) return;
      for (const t of arr) {
        if (!t?.code) continue;
        const tCode = String(t.code).trim();
        const segs = tCode.split(".").filter(Boolean);
        const topCode = segs.length >= 2 ? segs.slice(0, 2).join(".") : tCode;
        const tTitle = t.titleHi || t.titleHindi || t.title || "";
        const tTitleEn = t.titleEn || t.titleEnglish || t.title || "";
        const topNode = ensureTopic(topCode, segs.length === 2 ? tTitle : "", segs.length === 2 ? tTitleEn : "");
        let parentForSubs = topNode;
        if (segs.length >= 3) {
          const stCode = segs.slice(0, 3).join(".");
          parentForSubs = ensureChild(topNode, stCode, segs.length === 3 ? tTitle : "", segs.length === 3 ? tTitleEn : "");
        }
        if (Array.isArray(t.subTopics)) {
          for (const st of t.subTopics) {
            if (!st?.code) continue;
            const sc = String(st.code).trim();
            const ss = sc.split(".").filter(Boolean);
            const stTitle = st.titleHi || st.title || "";
            const stTitleEn = st.titleEn || st.title || "";
            if (ss.length === 3 && ss.slice(0, 2).join(".") === topCode) {
              ensureChild(topNode, sc, stTitle, stTitleEn);
            } else if (ss.length >= 4 && parentForSubs !== topNode && sc.startsWith(parentForSubs.code + ".")) {
              ensureChild(parentForSubs, sc, stTitle, stTitleEn);
            }
          }
        }
      }
    };

    seedList(taxonomy?.[ch.subject]?.[String(chNum)]);
    seedList(masterDoc?.ncertTopics);

    // Chapter-level unique stats + assign every question across BSEB, CBSE, NEET, JEE
    const chStats = Object.assign(emptyStats(), { _seen: new Set() });
    const allSources = [
      ["BSEB", bsebDoc],
      ["CBSE", cbseDoc],
      ["NEET", neetDoc],
      ["JEE", jeeDoc],
    ];

    for (const [srcName, doc] of allSources) {
      if (!doc) continue;
      for (const listKey of ["mcqs", "shortQuestions", "longQuestions", "expected2027"]) {
        const arr = doc[listKey];
        if (!Array.isArray(arr)) continue;
        for (const q of arr) {
          if (!q || typeof q !== "object" || !q.id) continue;
          bump(chStats, q);
          if (!globalSeen.has(q.id)) {
            globalSeen.add(q.id);
            totals.uniqueQuestions++;
            const lv = String(q.idMeta?.level || "L2").toUpperCase();
            if (totals.byLevel[lv] != null) totals.byLevel[lv]++;
            if (q.pyq?.isPyq) totals.pyqQuestions++;
          }

          // Canonical placement: prefer BSEB/master hierarchy code, fallback to topicCode
          const h = q.hierarchy || {};
          let tCode = h.topic?.code || "";
          let stCode = h.subTopic?.code || "";
          let sstCode = h.superSubTopic?.code || "";

          // For CBSE/NEET/JEE copies, if their topicCode belongs to a shifted chapter number
          // and we have a master topic matching the same trailing section (e.g. "2.1" -> "1.1"),
          // map cleanly when exact code isn't present in master topicMap.
          if (tCode && !topicMap.has(tCode) && srcName !== "BSEB" && chNum > 0) {
            const parts = String(tCode).split(".");
            if (parts.length >= 2) {
              const remapped = `${chNum}.${parts.slice(1).join(".")}`;
              if (topicMap.has(remapped)) {
                tCode = remapped;
                if (stCode) stCode = `${chNum}.${String(stCode).split(".").slice(1).join(".")}`;
                if (sstCode) sstCode = `${chNum}.${String(sstCode).split(".").slice(1).join(".")}`;
              }
            }
          }

          if (!tCode) continue;
          const topNode = ensureTopic(tCode, h.topic?.title || "", h.topic?.titleEn || "");
          bump(topNode.stats, q);

          if (stCode && stCode.startsWith(tCode + ".")) {
            const subNode = ensureChild(topNode, stCode, h.subTopic?.title || "", h.subTopic?.titleEn || "");
            bump(subNode.stats, q);

            if (sstCode && sstCode.startsWith(stCode + ".")) {
              const superNode = ensureChild(subNode, sstCode, h.superSubTopic?.title || "", h.superSubTopic?.titleEn || "");
              bump(superNode.stats, q);
            }
          }
        }
      }
    }

    const sortedTopics = [...topicMap.values()]
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
      .map((t) => {
        totals.topics++;
        const lvCount = ["L1", "L2", "L3", "L4"].filter((l) => t.stats[l] > 0).length;
        if (lvCount >= 2) totals.multiLevelTopics++;
        const subTopics = [...t.children.values()]
          .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
          .map((st) => {
            totals.subTopics++;
            const superSubTopics = [...st.children.values()]
              .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
              .map((ss) => {
                totals.superSubTopics++;
                return {
                  code: ss.code,
                  title: ss.title,
                  titleEn: ss.titleEn,
                  stats: stripSeen(ss.stats),
                };
              });
            return {
              code: st.code,
              title: st.title,
              titleEn: st.titleEn,
              stats: stripSeen(st.stats),
              superSubTopics,
            };
          });
        return {
          code: t.code,
          title: t.title,
          titleEn: t.titleEn,
          stats: stripSeen(t.stats),
          subTopics,
        };
      });

    totals.universalChapters++;
    indexChapters.push({
      universalChapterId: ch.universalChapterId,
      class: ch.class,
      subject: ch.subject,
      subjectCode: ch.subjectCode,
      title: ch.title,
      titleEn: ch.titleEn,
      rationalizationStatus: ch.rationalizationStatus,
      exams: ch.exams,
      boardChapterNumbers: {
        BSEB: ch.sources?.BSEB?.chapterNumber || null,
        CBSE: ch.sources?.CBSE?.chapterNumber || null,
        NEET: ch.sources?.NEET?.chapterNumber || null,
        JEE: ch.sources?.JEE?.chapterNumber || null,
      },
      stats: stripSeen(chStats),
      topics: sortedTopics,
    });
  }

  const out = {
    schemaVersion: "1.0.0",
    scope: mapDoc.scope,
    updatedAt: new Date().toISOString(),
    totals,
    chapters: indexChapters,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(out) + "\n"); // compact for fast API reads
  const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);

  console.log("=== UNIVERSAL TOPIC RECALL INDEX ===");
  console.log(JSON.stringify({ ...totals, fileSizeKb: Number(sizeKb) }, null, 2));
  const sample = indexChapters.find((c) => c.subject === "physics" && c.class === 12);
  console.log("\nSAMPLE CHAPTER:", sample.universalChapterId, "topics:", sample.topics.length);
  console.log("  Topic 1:", {
    code: sample.topics[0]?.code,
    titleEn: sample.topics[0]?.titleEn,
    L1: sample.topics[0]?.stats.L1,
    L2: sample.topics[0]?.stats.L2,
    L3: sample.topics[0]?.stats.L3,
    L4: sample.topics[0]?.stats.L4,
    pyq: sample.topics[0]?.stats.pyq,
    total: sample.topics[0]?.stats.total,
    subTopics: sample.topics[0]?.subTopics?.length,
  });
}

main();
