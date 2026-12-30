#!/usr/bin/env python3
"""
AbhyasOS Phase 4 index builder (Python 3 stdlib only).

Builds:
  1. exam_data/exams/by_exam/<safeExamId>.json + exam_data/exams/index.json
     (keeps exam_data/exams/competitive_exams.json intact for backward compatibility)
  2. _meta/taxonomy/<board>/<class>/<subject>.json + _meta/taxonomy/index.json
     (unique files per shared chapter path; index maps all subjectIds -> relative file)
  3. _meta/tags_index.json
     (aggregates question counts by tag, dataset, marks, board, layer, difficulty)
  4. _meta/manifest.json refresh
     (schemaVersion 2.0.0, index pointers, dataset summaries, totals, preserved notes)

Usage:
  python3 apps/php/scripts/build_indices.py --dry-run
  python3 apps/php/scripts/build_indices.py --apply
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

IGNORE_DIRS = {"cache", "logs", ".git", "__pycache__"}
INDEX_POINTERS = {
    "tagsRegistry": "_meta/tags_registry.json",
    "pathAliases": "_meta/path_aliases.json",
    "tagsIndex": "_meta/tags_index.json",
    "subjectsIndex": "_meta/subjects_index.json",
    "taxonomyIndex": "_meta/taxonomy/index.json",
    "revisionIndex": "revision_data/index.json",
    "under10Index": "pyq_data/under10/index.json",
    "jnvstIndex": "pyq_data/under10/jnvst/index.json",
    "olympiadIndex": "pyq_data/competitive/olympiad_ntse/index.json",
    "modelPapersIndex": "model_papers/index.json",
    "competitiveExamsIndex": "exam_data/exams/index.json",
}
SAFE_ID_RE = re.compile(r"[^A-Za-z0-9_\-]")
CLASS_SUFFIX_RE = re.compile(r"(cb12|cb11|bseb11|10|11|12|6|7|8|9)$", re.IGNORECASE)


def dump_compact(obj: Any) -> bytes:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def dump_pretty(obj: Any) -> bytes:
    return (json.dumps(obj, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


def write_bytes_atomic(path: Path, payload: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.tmp.{os.getpid()}")
    tmp.write_bytes(payload)
    os.replace(tmp, path)


def safe_id(raw: str) -> str:
    cleaned = SAFE_ID_RE.sub("_", raw.strip())
    return cleaned or "unknown"


def is_dict_topic_list(val: Any) -> bool:
    return isinstance(val, list) and len(val) > 0 and isinstance(val[0], dict)


def build_competitive_exams_split(
    data_root: Path,
    now_iso: str,
    apply: bool,
) -> tuple[dict[str, Any], dict[Path, int]]:
    src = data_root / "exam_data" / "exams" / "competitive_exams.json"
    if not src.is_file():
        raise FileNotFoundError(f"Missing {src}")

    src_bytes = src.stat().st_size
    raw = json.loads(src.read_text(encoding="utf-8"))
    exams = raw.get("exams") if isinstance(raw, dict) else None
    if not isinstance(exams, list):
        raise ValueError("Expected 'exams' list in competitive_exams.json")

    updated_at = str(raw.get("updatedAt") or "")
    out_dir = data_root / "exam_data" / "exams" / "by_exam"
    index_path = data_root / "exam_data" / "exams" / "index.json"

    planned_sizes: dict[Path, int] = {}
    summaries: list[dict[str, Any]] = []
    seen_files: set[str] = set()
    total_split_bytes = 0

    for exam in exams:
        if not isinstance(exam, dict):
            continue
        eid = str(exam.get("examId") or exam.get("id") or "")
        sid = safe_id(eid)
        fname = f"{sid}.json"
        if fname in seen_files:
            raise ValueError(f"Duplicate sanitized exam filename: {fname} (from {eid!r})")
        seen_files.add(fname)

        payload_obj: dict[str, Any] = {
            "schemaVersion": "2.0.0",
            "updatedAt": updated_at,
        }
        for k, v in exam.items():
            payload_obj[k] = v

        payload_bytes = dump_compact(payload_obj)
        target_path = out_dir / fname
        planned_sizes[target_path] = len(payload_bytes)
        total_split_bytes += len(payload_bytes)

        if apply:
            write_bytes_atomic(target_path, payload_bytes)

        counts: dict[str, int] = {}
        for k, v in exam.items():
            if isinstance(v, list):
                counts[k] = len(v)

        summaries.append({
            "examId": eid,
            "title": str(exam.get("title") or ""),
            "titleHi": str(exam.get("titleHi") or ""),
            "tier": str(exam.get("tier") or ""),
            "targetClasses": exam.get("targetClasses") if isinstance(exam.get("targetClasses"), list) else [],
            "subjectCount": len(exam.get("subjects")) if isinstance(exam.get("subjects"), list) else 0,
            "totalMarks": exam.get("totalMarks"),
            "durationMinutes": exam.get("durationMinutes"),
            "examDate": exam.get("examDate"),
            "countdownEnabled": bool(exam.get("countdownEnabled", False)),
            "counts": counts,
            "bytes": len(payload_bytes),
            "file": f"by_exam/{fname}",
        })

    index_obj = {
        "schemaVersion": "2.0.0",
        "generatedAt": now_iso,
        "updatedAt": updated_at,
        "source": "exam_data/exams/competitive_exams.json",
        "sourceBytes": src_bytes,
        "totalSplitBytes": total_split_bytes,
        "examCount": len(summaries),
        "exams": summaries,
    }
    index_bytes = dump_pretty(index_obj)
    planned_sizes[index_path] = len(index_bytes)
    if apply:
        write_bytes_atomic(index_path, index_bytes)

    return {
        "sourceBytes": src_bytes,
        "indexBytes": len(index_bytes),
        "totalSplitBytes": total_split_bytes,
        "examCount": len(summaries),
        "reductionRatio": round(len(index_bytes) / src_bytes, 6) if src_bytes else 0.0,
    }, planned_sizes


def build_taxonomy_cache(
    data_root: Path,
    now_iso: str,
    apply: bool,
) -> tuple[dict[str, Any], dict[Path, int]]:
    meta_dir = data_root / "_meta"
    subjects_path = meta_dir / "subjects_index.json"
    topic_tax_path = meta_dir / "topic_taxonomy.json"
    tax_root = meta_dir / "taxonomy"

    subjects_index = json.loads(subjects_path.read_text(encoding="utf-8"))
    if not isinstance(subjects_index, list):
        raise ValueError("Expected list in _meta/subjects_index.json")

    topic_taxonomy: dict[str, Any] = {}
    if topic_tax_path.is_file():
        loaded = json.loads(topic_tax_path.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            topic_taxonomy = loaded

    subject_map: dict[str, str] = {}
    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)

    for row in subjects_index:
        if not isinstance(row, dict) or not isinstance(row.get("i"), str):
            continue
        sid = row["i"]
        chs = row.get("c")
        if not isinstance(chs, list) or not chs:
            continue
        first_file = str(chs[0].get("f") or "")
        parts = first_file.replace("\\", "/").strip("/").split("/")
        # Expected: boards/<board>/<class>/<subject>/ch01.json
        if len(parts) >= 5 and parts[0] == "boards":
            board, cls_id, subj_dir = safe_id(parts[1]), safe_id(parts[2]), safe_id(parts[3])
            rel_out = f"{board}/{cls_id}/{subj_dir}.json"
        else:
            rel_out = f"other/{safe_id(sid)}.json"
        subject_map[sid] = rel_out
        grouped[rel_out].append(row)

    planned_sizes: dict[Path, int] = {}
    shared_paths: dict[str, list[str]] = {}
    total_bytes = 0
    total_chapters = 0
    fallback_chapters = 0
    empty_chapters = 0

    for rel_out in sorted(grouped.keys()):
        rows = grouped[rel_out]
        sids = [str(r["i"]) for r in rows]
        # Prefer BSEB/canonical ID if shared (e.g. physicsbseb11 before physicscb11)
        canonical_row = rows[0]
        if len(rows) > 1:
            shared_paths[rel_out] = sids
            for r in rows:
                if "bseb" in str(r["i"]).lower():
                    canonical_row = r
                    break

        canonical_id = str(canonical_row["i"])
        base_key = CLASS_SUFFIX_RE.sub("", canonical_id).lower()
        chapters_out: dict[str, Any] = {}
        chapters_meta: list[dict[str, Any]] = []

        for ch in canonical_row.get("c", []):
            if not isinstance(ch, dict) or "i" not in ch:
                continue
            cid_int = int(ch["i"])
            cid_str = str(cid_int)
            ch_rel = str(ch.get("f") or "")
            chapters_meta.append({
                "id": cid_int,
                "titleHi": str(ch.get("h") or ""),
                "titleEn": str(ch.get("e") or ""),
                "marks": str(ch.get("m") or ""),
            })

            ch_path = data_root / "notes_data" / ch_rel
            ch_topics: Any = None
            if ch_path.is_file():
                ch_data = json.loads(ch_path.read_text(encoding="utf-8"))
                if isinstance(ch_data, dict):
                    ch_topics = ch_data.get("ncertTopics")

            chosen: Any = []
            if is_dict_topic_list(ch_topics):
                chosen = ch_topics
            else:
                tt_entry = None
                for lookup_key in (canonical_id, *sids, base_key):
                    cand = topic_taxonomy.get(lookup_key)
                    if isinstance(cand, dict) and is_dict_topic_list(cand.get(cid_str)):
                        tt_entry = cand[cid_str]
                        break
                if tt_entry is not None:
                    chosen = tt_entry
                    fallback_chapters += 1
                elif isinstance(ch_topics, list) and len(ch_topics) > 0:
                    chosen = ch_topics
                else:
                    chosen = []
                    empty_chapters += 1

            chapters_out[cid_str] = chosen
            total_chapters += 1

        rel_parts = rel_out[:-5].split("/") if rel_out.endswith(".json") else rel_out.split("/")
        tax_obj: dict[str, Any] = {
            "schemaVersion": "2.0.0",
            "subjectId": canonical_id,
            "board": rel_parts[0] if len(rel_parts) >= 3 else "",
            "classId": rel_parts[1] if len(rel_parts) >= 3 else "",
            "subject": rel_parts[2] if len(rel_parts) >= 3 else rel_parts[-1],
            "chaptersMeta": chapters_meta,
            "chapters": chapters_out,
        }
        if len(sids) > 1:
            tax_obj["sharedSubjectIds"] = sids

        payload_bytes = dump_compact(tax_obj)
        out_path = tax_root / rel_out
        planned_sizes[out_path] = len(payload_bytes)
        total_bytes += len(payload_bytes)
        if apply:
            write_bytes_atomic(out_path, payload_bytes)

    index_obj = {
        "schemaVersion": "2.0.0",
        "generatedAt": now_iso,
        "uniqueFiles": len(grouped),
        "subjectCount": len(subject_map),
        "totalChapters": total_chapters,
        "totalBytes": total_bytes,
        "fallbackChaptersFromTopicTaxonomy": fallback_chapters,
        "emptyChapters": empty_chapters,
        "sharedPaths": shared_paths,
        "subjects": dict(sorted(subject_map.items())),
    }
    index_path = tax_root / "index.json"
    index_bytes = dump_pretty(index_obj)
    planned_sizes[index_path] = len(index_bytes)
    if apply:
        write_bytes_atomic(index_path, index_bytes)

    return {
        "uniqueFiles": len(grouped),
        "subjectCount": len(subject_map),
        "totalChapters": total_chapters,
        "totalBytes": total_bytes,
        "indexBytes": len(index_bytes),
        "fallbackChapters": fallback_chapters,
        "emptyChapters": empty_chapters,
    }, planned_sizes


def infer_board(item: dict[str, Any], rel_parts: tuple[str, ...]) -> str:
    b = item.get("board")
    if isinstance(b, str) and b.strip():
        return b.strip().upper()
    if "bseb" in rel_parts:
        return "BSEB"
    if "cbse" in rel_parts:
        return "CBSE"
    return "ALL"


def sort_key_int_or_str(k: str) -> tuple[int, int, str]:
    try:
        return (0, int(k), k)
    except ValueError:
        return (1, 0, k)


def build_tags_index(
    data_root: Path,
    now_iso: str,
    apply: bool,
) -> tuple[dict[str, Any], dict[Path, int]]:
    total_questions = 0
    by_dataset: Counter[str] = Counter()
    by_marks: Counter[str] = Counter()
    by_board: Counter[str] = Counter()
    by_layer: Counter[str] = Counter()
    by_difficulty: Counter[str] = Counter()
    by_tag: dict[str, dict[str, Any]] = {}

    def record(item: dict[str, Any], dataset: str, rel_parts: tuple[str, ...]) -> None:
        nonlocal total_questions
        total_questions += 1
        by_dataset[dataset] += 1

        marks_raw = item.get("marks")
        marks_key = str(int(marks_raw)) if isinstance(marks_raw, (int, float)) and not isinstance(marks_raw, bool) else (str(marks_raw).strip() if marks_raw is not None and str(marks_raw).strip() else "unknown")
        by_marks[marks_key] += 1

        board_key = infer_board(item, rel_parts)
        by_board[board_key] += 1

        layer_raw = item.get("layer")
        layer_key = str(int(layer_raw)) if isinstance(layer_raw, (int, float)) and not isinstance(layer_raw, bool) else (str(layer_raw).strip() if layer_raw is not None and str(layer_raw).strip() else "unknown")
        by_layer[layer_key] += 1

        diff_raw = item.get("difficulty")
        diff_key = str(diff_raw).strip().lower() if isinstance(diff_raw, str) and diff_raw.strip() else "unknown"
        by_difficulty[diff_key] += 1

        tags = item.get("tags")
        if isinstance(tags, list):
            for t in set(x for x in tags if isinstance(x, str) and x.strip()):
                entry = by_tag.get(t)
                if entry is None:
                    entry = {
                        "total": 0,
                        "byDataset": Counter(),
                        "byMarks": Counter(),
                        "byLayer": Counter(),
                    }
                    by_tag[t] = entry
                entry["total"] += 1
                entry["byDataset"][dataset] += 1
                entry["byMarks"][marks_key] += 1
                entry["byLayer"][layer_key] += 1

    # 1. notes_data/boards/
    boards_dir = data_root / "notes_data" / "boards"
    if boards_dir.is_dir():
        for path in sorted(boards_dir.rglob("*.json")):
            rel_parts = path.relative_to(data_root).parts
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                continue
            for qkey in ("mcqs", "shortQuestions", "longQuestions"):
                arr = data.get(qkey)
                if isinstance(arr, list):
                    for item in arr:
                        if isinstance(item, dict):
                            record(item, "chapter_notes", rel_parts)

    # 2. model_papers/{bseb,cbse}/
    for board in ("bseb", "cbse"):
        mp_dir = data_root / "model_papers" / board
        if not mp_dir.is_dir():
            continue
        for path in sorted(mp_dir.rglob("*.json")):
            if path.name == "index.json":
                continue
            rel_parts = path.relative_to(data_root).parts
            data = json.loads(path.read_text(encoding="utf-8"))
            papers = data if isinstance(data, list) else (data.get("papers") if isinstance(data, dict) else [])
            if not isinstance(papers, list):
                continue
            for paper in papers:
                if not isinstance(paper, dict):
                    continue
                for qkey in ("mcqs", "shortQuestions", "longQuestions"):
                    arr = paper.get(qkey)
                    if isinstance(arr, list):
                        for item in arr:
                            if isinstance(item, dict):
                                record(item, "model_papers", rel_parts)

    # 3. pyq_data/practice_bank/
    pb_dir = data_root / "pyq_data" / "practice_bank"
    if pb_dir.is_dir():
        for path in sorted(pb_dir.rglob("*.json")):
            if path.name == "index.json":
                continue
            rel_parts = path.relative_to(data_root).parts
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                continue
            for qkey in ("mcqs", "shortQuestions", "longQuestions"):
                arr = data.get(qkey)
                if isinstance(arr, list):
                    for item in arr:
                        if isinstance(item, dict):
                            record(item, "practice_bank", rel_parts)

    # 4. pyq_data/competitive/{neet,jee}/
    for exam in ("neet", "jee"):
        ex_dir = data_root / "pyq_data" / "competitive" / exam
        if not ex_dir.is_dir():
            continue
        for path in sorted(ex_dir.rglob("*.json")):
            if path.name == "index.json":
                continue
            rel_parts = path.relative_to(data_root).parts
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                continue
            for qkey in ("mcqs", "shortQuestions", "longQuestions", "questions"):
                arr = data.get(qkey)
                if isinstance(arr, list):
                    for item in arr:
                        if isinstance(item, dict):
                            record(item, "competitive_bank", rel_parts)

    # 5. pyq_data/under10/ (split chapter files only)
    u10_dir = data_root / "pyq_data" / "under10"
    if u10_dir.is_dir():
        for path in sorted(u10_dir.rglob("*.json")):
            if path.name in ("index.json", "under10_pyq_sets.json", "jnvst_pyq_sets.json"):
                continue
            rel_parts = path.relative_to(data_root).parts
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                continue
            for qkey in ("mcqs", "shortQuestions", "longQuestions", "questions"):
                arr = data.get(qkey)
                if isinstance(arr, list):
                    for item in arr:
                        if isinstance(item, dict):
                            record(item, "under10_jnvst", rel_parts)

    # 6. pyq_data/competitive/olympiad_ntse/ (split chapter files only)
    oly_dir = data_root / "pyq_data" / "competitive" / "olympiad_ntse"
    if oly_dir.is_dir():
        for path in sorted(oly_dir.rglob("*.json")):
            if path.name in ("index.json", "competitive_pyq_sets.json"):
                continue
            rel_parts = path.relative_to(data_root).parts
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                continue
            for qkey in ("mcqs", "shortQuestions", "longQuestions", "questions"):
                arr = data.get(qkey)
                if isinstance(arr, list):
                    for item in arr:
                        if isinstance(item, dict):
                            record(item, "olympiad_ntse", rel_parts)

    by_tag_out: dict[str, Any] = {}
    for tag, info in sorted(by_tag.items(), key=lambda kv: (-kv[1]["total"], kv[0])):
        by_tag_out[tag] = {
            "total": info["total"],
            "byDataset": dict(sorted(info["byDataset"].items())),
            "byMarks": {k: info["byMarks"][k] for k in sorted(info["byMarks"].keys(), key=sort_key_int_or_str)},
            "byLayer": {k: info["byLayer"][k] for k in sorted(info["byLayer"].keys(), key=sort_key_int_or_str)},
        }

    tags_index_obj = {
        "schemaVersion": "2.0.0",
        "generatedAt": now_iso,
        "totalQuestions": total_questions,
        "byDataset": dict(sorted(by_dataset.items())),
        "byMarks": {k: by_marks[k] for k in sorted(by_marks.keys(), key=sort_key_int_or_str)},
        "byBoard": dict(sorted(by_board.items())),
        "byLayer": {k: by_layer[k] for k in sorted(by_layer.keys(), key=sort_key_int_or_str)},
        "byDifficulty": dict(sorted(by_difficulty.items())),
        "byTag": by_tag_out,
    }

    out_path = data_root / "_meta" / "tags_index.json"
    out_bytes = dump_pretty(tags_index_obj)
    if apply:
        write_bytes_atomic(out_path, out_bytes)

    top_tags = [(k, v["total"]) for k, v in list(by_tag_out.items())[:10]]
    return {
        "totalQuestions": total_questions,
        "byDataset": tags_index_obj["byDataset"],
        "byMarks": tags_index_obj["byMarks"],
        "byBoard": tags_index_obj["byBoard"],
        "byLayer": tags_index_obj["byLayer"],
        "byDifficulty": tags_index_obj["byDifficulty"],
        "uniqueTags": len(by_tag_out),
        "topTags": top_tags,
        "indexBytes": len(out_bytes),
    }, {out_path: len(out_bytes)}


def scan_json_stats(
    data_root: Path,
    planned_sizes: dict[Path, int],
) -> tuple[int, int, dict[str, dict[str, int]]]:
    seen: dict[Path, int] = {}
    for p in data_root.rglob("*.json"):
        rel_parts = p.relative_to(data_root).parts
        if any(part in IGNORE_DIRS for part in rel_parts):
            continue
        seen[p] = p.stat().st_size

    # Overlay planned sizes (covers --dry-run accurately and avoids stale values)
    for p, sz in planned_sizes.items():
        seen[p] = sz

    per_top: dict[str, dict[str, int]] = defaultdict(lambda: {"files": 0, "bytes": 0})
    total_bytes = 0
    for p, sz in seen.items():
        total_bytes += sz
        top = p.relative_to(data_root).parts[0]
        per_top[top]["files"] += 1
        per_top[top]["bytes"] += sz

    return len(seen), total_bytes, dict(sorted(per_top.items()))


def dir_stats(
    base: Path,
    planned_sizes: dict[Path, int],
    exclude_names: set[str] | None = None,
) -> dict[str, int]:
    files: dict[Path, int] = {}
    if base.is_dir():
        for p in base.rglob("*.json"):
            if exclude_names and p.name in exclude_names:
                continue
            files[p] = p.stat().st_size
    for p, sz in planned_sizes.items():
        try:
            p.relative_to(base)
        except ValueError:
            continue
        if exclude_names and p.name in exclude_names:
            continue
        files[p] = sz
    return {"files": len(files), "bytes": sum(files.values())}


def refresh_manifest(
    data_root: Path,
    now_iso: str,
    exams_summary: dict[str, Any],
    taxonomy_summary: dict[str, Any],
    tags_summary: dict[str, Any],
    planned_sizes: dict[Path, int],
    apply: bool,
) -> tuple[dict[str, Any], int]:
    manifest_path = data_root / "_meta" / "manifest.json"
    existing: dict[str, Any] = {}
    if manifest_path.is_file():
        loaded = json.loads(manifest_path.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            existing = loaded

    # Pre-account for manifest.json itself using existing size as seed, then re-size cleanly
    counts = dict(existing.get("counts") or {})
    counts.update({
        "competitiveExamsSplit": exams_summary["examCount"],
        "competitiveExamsIndexBytes": exams_summary["indexBytes"],
        "taxonomyUniqueFiles": taxonomy_summary["uniqueFiles"],
        "taxonomySubjects": taxonomy_summary["subjectCount"],
        "indexedQuestions": tags_summary["totalQuestions"],
        "indexedTags": tags_summary["uniqueTags"],
    })

    rev_idx_path = data_root / "revision_data" / "index.json"
    rev_chapters = counts.get("revisionChapters")
    if rev_idx_path.is_file():
        try:
            rev_idx = json.loads(rev_idx_path.read_text(encoding="utf-8"))
            if isinstance(rev_idx, dict) and isinstance(rev_idx.get("totalChapters"), int):
                rev_chapters = rev_idx["totalChapters"]
        except Exception:
            pass

    datasets = {
        "chapterNotes": {
            **dir_stats(data_root / "notes_data" / "boards", planned_sizes),
            "questions": tags_summary["byDataset"].get("chapter_notes", 0),
        },
        "revisionData": {
            **dir_stats(data_root / "revision_data", planned_sizes, exclude_names={"index.json"}),
            "chapters": rev_chapters or 0,
        },
        "modelPapers": {
            **dir_stats(data_root / "model_papers", planned_sizes, exclude_names={"index.json"}),
            "questions": tags_summary["byDataset"].get("model_papers", 0),
        },
        "practiceBank": {
            **dir_stats(data_root / "pyq_data" / "practice_bank", planned_sizes, exclude_names={"index.json"}),
            "questions": tags_summary["byDataset"].get("practice_bank", 0),
        },
        "competitiveBank": {
            "neet": dir_stats(data_root / "pyq_data" / "competitive" / "neet", planned_sizes, exclude_names={"index.json"}),
            "jee": dir_stats(data_root / "pyq_data" / "competitive" / "jee", planned_sizes, exclude_names={"index.json"}),
            "questions": tags_summary["byDataset"].get("competitive_bank", 0),
        },
        "under10Jnvst": {
            **dir_stats(data_root / "pyq_data" / "under10", planned_sizes, exclude_names={"index.json", "under10_pyq_sets.json", "jnvst_pyq_sets.json"}),
            "questions": tags_summary["byDataset"].get("under10_jnvst", 0),
        },
        "olympiadNtse": {
            **dir_stats(data_root / "pyq_data" / "competitive" / "olympiad_ntse", planned_sizes, exclude_names={"index.json", "competitive_pyq_sets.json"}),
            "questions": tags_summary["byDataset"].get("olympiad_ntse", 0),
        },
        "examData": {
            **dir_stats(data_root / "exam_data", planned_sizes),
            "competitiveExams": exams_summary["examCount"],
        },
        "taxonomyCache": {
            **dir_stats(data_root / "_meta" / "taxonomy", planned_sizes, exclude_names={"index.json"}),
            "subjects": taxonomy_summary["subjectCount"],
        },
    }

    manifest: dict[str, Any] = {
        "schemaVersion": "2.0.0",
        "layout": "v2",
        "generatedAt": now_iso,
    }
    if "migratedAt" in existing:
        manifest["migratedAt"] = existing["migratedAt"]
    manifest["totalJsonFiles"] = 0
    manifest["totalBytes"] = 0
    manifest["indices"] = INDEX_POINTERS
    manifest["counts"] = counts
    manifest["datasets"] = datasets
    if "sharedPaths" in existing:
        manifest["sharedPaths"] = existing["sharedPaths"]
    if "retainedLegacy" in existing:
        manifest["retainedLegacy"] = existing["retainedLegacy"]
    if "locations" in existing:
        manifest["locations"] = existing["locations"]

    # Two-pass byte convergence for manifest.json's own byte length
    for _ in range(3):
        temp_bytes = dump_pretty(manifest)
        overlay = dict(planned_sizes)
        overlay[manifest_path] = len(temp_bytes)
        total_files, total_bytes, _ = scan_json_stats(data_root, overlay)
        manifest["totalJsonFiles"] = total_files
        manifest["totalBytes"] = total_bytes

    final_bytes = dump_pretty(manifest)
    if apply:
        write_bytes_atomic(manifest_path, final_bytes)

    return manifest, len(final_bytes)


def main() -> int:
    default_root = Path(__file__).resolve().parent.parent / "data"
    parser = argparse.ArgumentParser(description="Build Phase 4 indices and split competitive_exams.json.")
    parser.add_argument("--data-root", type=Path, default=default_root, help="Path to apps/php/data")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dry-run", action="store_true", help="Compute and report without writing files")
    mode.add_argument("--apply", action="store_true", help="Write generated indices and split files")
    args = parser.parse_args()

    data_root = args.data_root.resolve()
    if not data_root.is_dir():
        print(f"ERROR: data root not found: {data_root}", file=sys.stderr)
        return 1

    apply = bool(args.apply)
    now_iso = datetime.now(timezone.utc).isoformat()
    planned: dict[Path, int] = {}

    exams_summary, exam_sizes = build_competitive_exams_split(data_root, now_iso, apply)
    planned.update(exam_sizes)

    taxonomy_summary, tax_sizes = build_taxonomy_cache(data_root, now_iso, apply)
    planned.update(tax_sizes)

    tags_summary, tag_sizes = build_tags_index(data_root, now_iso, apply)
    planned.update(tag_sizes)

    manifest, manifest_bytes = refresh_manifest(
        data_root, now_iso, exams_summary, taxonomy_summary, tags_summary, planned, apply
    )

    label = "APPLY" if apply else "DRY-RUN"
    print(f"=== AbhyasOS Phase 4 build_indices ({label}) ===")
    print(
        f"[1] competitive_exams.json split: {exams_summary['examCount']} exams | "
        f"{exams_summary['sourceBytes'] / (1024 * 1024):.2f} MB -> index.json {exams_summary['indexBytes'] / 1024:.1f} KB "
        f"(by_exam total: {exams_summary['totalSplitBytes'] / (1024 * 1024):.2f} MB, "
        f"ratio={exams_summary['reductionRatio']:.4f})"
    )
    print(
        f"[2] _meta/taxonomy/: {taxonomy_summary['uniqueFiles']} unique files "
        f"({taxonomy_summary['subjectCount']} subjects mapped, {taxonomy_summary['totalChapters']} chapters, "
        f"topic_taxonomy fallback={taxonomy_summary['fallbackChapters']}, empty={taxonomy_summary['emptyChapters']}, "
        f"total={taxonomy_summary['totalBytes'] / 1024:.1f} KB, index={taxonomy_summary['indexBytes'] / 1024:.1f} KB)"
    )
    print(
        f"[3] _meta/tags_index.json: totalQuestions={tags_summary['totalQuestions']} | "
        f"uniqueTags={tags_summary['uniqueTags']} | size={tags_summary['indexBytes'] / 1024:.1f} KB"
    )
    print(f"    byDataset:    {tags_summary['byDataset']}")
    print(f"    byMarks:      {tags_summary['byMarks']}")
    print(f"    byBoard:      {tags_summary['byBoard']}")
    print(f"    byLayer:      {tags_summary['byLayer']}")
    print(f"    byDifficulty: {tags_summary['byDifficulty']}")
    print(f"    topTags:      {tags_summary['topTags']}")
    print(
        f"[4] _meta/manifest.json: totalJsonFiles={manifest['totalJsonFiles']} | "
        f"totalBytes={manifest['totalBytes']} ({manifest['totalBytes'] / (1024 * 1024):.2f} MB) | "
        f"manifestSize={manifest_bytes / 1024:.1f} KB"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
