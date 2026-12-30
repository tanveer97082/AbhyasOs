#!/usr/bin/env python3
"""
AbhyasOS Data v1 -> v2 Migration Script (Python 3 stdlib only).

Moves apps/php/data/notes_data/ legacy folders into the v2 layout:
  - notes_data/boards/{bseb,cbse}/class<N>/<subject>/chXX.json
  - notes_data/ebooks/official_ebooks.json
  - notes_data/_fixtures/ (kept in place; referenced by root Node scripts)
  - _meta/{subjects_index.json, topic_taxonomy.json, path_aliases.json, manifest.json, tags_registry.json}
  - revision_data/boards/{bseb,cbse}/class<N>/<subject>/chXX.json + revision_data/index.json
  - pyq_data/under10/ (legacy under10_pyq_sets.json + chapter-wise splits + index.json)
  - pyq_data/under10/jnvst/ (legacy jnvst_pyq_sets.json + chapter-wise splits + index.json)
  - pyq_data/competitive/<exam>/<subject>/class<N>/ (from neet_jee_bank/)
  - pyq_data/competitive/olympiad_ntse/ (legacy competitive_pyq_sets.json + chapter-wise splits + index.json)
  - pyq_data/practice_bank/
  - model_papers/{index.json, bseb/*.json, cbse/*.json}
  - exam_data/{calendar, notices, syllabus, exams}/

Supports --dry-run (default if neither flag given) and --apply.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REVISION_FIELDS = (
    "id",
    "unitId",
    "unitLabel",
    "unitLabelEn",
    "titleHindi",
    "titleEnglish",
    "bsebMarksRange",
    "overview",
    "overviewEn",
    "keyPointGroups",
    "keyPointGroupsEn",
    "definitions",
    "table",
    "tableEn",
    "secondaryTable",
    "secondaryTableEn",
    "importantFacts",
    "importantFactsEn",
    "diagram",
    "ncertTopics",
    "expected2027",
)

ROOT_BSEB12_SUBJECTS = ("biology", "chemistry", "physics", "mathematics", "english", "hindi", "urdu")
CLASS11_SHARED_BSEB = ("physics", "chemistry", "mathematics", "biology", "economics", "history", "politicalscience")
CLASS11_BSEB_LANGS = {
    "bseb-english": "english",
    "bseb-hindi": "hindi",
    "urdu": "urdu",
}
CLASS11_CBSE_LANGS = {
    "english": "english",
    "hindi": "hindi",
    "cb-urdu": "urdu",
}
CLASS12_BSEB_HUM = ("economics", "history", "politicalscience")
CLASS12_CBSE_SUBJ = {
    "biology": "biology",
    "chemistry": "chemistry",
    "physics": "physics",
    "mathematics": "mathematics",
    "englishcb12": "english",
    "hindicb12": "hindi",
    "urducb12": "urdu",
}
EXAM_DATA_FILES = {
    "exam_calendar.json": "exam_data/calendar/exam_calendar.json",
    "countdown_timers.json": "exam_data/calendar/countdown_timers.json",
    "bseb_2027_notices.json": "exam_data/notices/bseb_2027_notices.json",
    "jee_official_feed.json": "exam_data/notices/jee_official_feed.json",
    "neet_official_feed.json": "exam_data/notices/neet_official_feed.json",
    "syllabus_scope.json": "exam_data/syllabus/syllabus_scope.json",
    "competitive_exams.json": "exam_data/exams/competitive_exams.json",
    "exam_track_packs.json": "exam_data/exams/exam_track_packs.json",
}
NEET_JEE_PACK_RE = re.compile(r"^(neet|jee)-([a-z]+)(\d+)$")


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def write_json_atomic(path: Path, payload: Any, *, compact: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if compact:
        text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    else:
        text = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def map_notes_rel(old_rel: str) -> str:
    """Maps a legacy chapter path (relative to notes_data/) to its v2 path (relative to notes_data/)."""
    rel = old_rel.replace("\\", "/").lstrip("/")
    if rel.startswith("boards/"):
        return rel

    parts = rel.split("/")
    if len(parts) < 2:
        return rel

    top = parts[0]
    rest = "/".join(parts[1:])

    if re.fullmatch(r"class(6|7|8|9|10)", top):
        return f"boards/bseb/{top}/{rest}"

    if top == "class11" and len(parts) >= 3:
        subj = parts[1]
        tail = "/".join(parts[2:])
        if subj in CLASS11_BSEB_LANGS:
            return f"boards/bseb/class11/{CLASS11_BSEB_LANGS[subj]}/{tail}"
        if subj in CLASS11_CBSE_LANGS:
            return f"boards/cbse/class11/{CLASS11_CBSE_LANGS[subj]}/{tail}"
        if subj in CLASS11_SHARED_BSEB:
            return f"boards/bseb/class11/{subj}/{tail}"
        return f"boards/bseb/class11/{subj}/{tail}"

    if top == "class12" and len(parts) >= 3:
        subj = parts[1]
        tail = "/".join(parts[2:])
        return f"boards/bseb/class12/{subj}/{tail}"

    if top == "class12cbse" and len(parts) >= 3:
        subj = parts[1]
        tail = "/".join(parts[2:])
        mapped_subj = CLASS12_CBSE_SUBJ.get(subj, subj)
        return f"boards/cbse/class12/{mapped_subj}/{tail}"

    if top in ROOT_BSEB12_SUBJECTS:
        return f"boards/bseb/class12/{top}/{rest}"

    return rel


def infer_class_id(s: dict[str, Any], default: str = "general") -> str:
    cid = str(s.get("classId") or "").strip().lower()
    if cid:
        return cid
    text = f"{s.get('id', '')} {s.get('title', '')}".lower()
    m = re.search(r"class[\s_\-]?(\d+)", text)
    if m:
        return f"class{m.group(1)}"
    return default


def infer_subject_id(s: dict[str, Any], default: str = "general") -> str:
    sid = str(s.get("subjectId") or "").strip().lower()
    if sid:
        return sid
    sid = str(s.get("id") or "").lower()
    if "math" in sid:
        return "mathematics"
    if "sci" in sid:
        return "science"
    if "phy" in sid:
        return "physics"
    if "chem" in sid:
        return "chemistry"
    if "bio" in sid:
        return "biology"
    return default


def infer_chapter_num(s: dict[str, Any], default_num: int = 1) -> tuple[int, str]:
    sid = str(s.get("id") or "")
    # e.g. comp-phy-1-2025 -> 1
    m = re.search(r"-(\d+)-20\d{2}$", sid)
    if m and int(m.group(1)) <= 99:
        num = int(m.group(1))
        return num, f"ch{num:02d}"
    title = str(s.get("title") or "").strip()
    if title:
        return default_num, f"ch{default_num:02d}"
    return default_num, f"ch{default_num:02d}"


def build_split_pyq_chapters(
    sets: list[dict[str, Any]],
    *,
    mode: str,
    source_file_rel: str,
) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    """
    Splits PYQ sets into chapter-wise merged JSON payloads.

    mode == 'class_subject': <classId>/<subjectId>/ch01.json (for under10 & jnvst)
    mode == 'subject_chapter': <subjectId>/ch<NN>.json (for olympiad_ntse)
    """
    groups: dict[str, dict[str, Any]] = {}
    seen_ids: dict[str, dict[str, set[str]]] = {}
    comp_slug_chapter_num: dict[tuple[str, str], int] = {}

    for idx_s, s in enumerate(sets, start=1):
        if not isinstance(s, dict):
            continue
        subj = infer_subject_id(s)
        cls = infer_class_id(s, default="class11" if mode == "subject_chapter" else "general")
        year = s.get("year")
        if mode == "class_subject":
            rel_key = f"{cls}/{subj}/ch01.json"
            ch_id = 1
        else:
            raw_id = str(s.get("id") or "")
            m_num = re.search(r"-(\d+)-20\d{2}$", raw_id)
            if m_num and int(m_num.group(1)) <= 99:
                ch_id = int(m_num.group(1))
            else:
                slug = re.sub(r"-20\d{2}$", "", raw_id) or f"set-{idx_s}"
                key_slug = (subj, slug)
                if key_slug not in comp_slug_chapter_num:
                    used = {g["chapterId"] for k, g in groups.items() if k.startswith(f"{subj}/")}
                    cand = 1
                    while cand in used:
                        cand += 1
                    comp_slug_chapter_num[key_slug] = cand
                ch_id = comp_slug_chapter_num[key_slug]
            rel_key = f"{subj}/ch{ch_id:02d}.json"

        if rel_key not in groups:
            groups[rel_key] = {
                "chapterId": ch_id,
                "classId": cls,
                "subjectId": subj,
                "title": str(s.get("title") or f"{cls} {subj}"),
                "titleEn": str(s.get("titleEn") or ""),
                "years": [],
                "setIds": [],
                "mcqs": [],
                "shortQuestions": [],
                "longQuestions": [],
                "meta": {
                    "generatedFrom": source_file_rel,
                    "schemaVersion": "2.0.0",
                    "type": "pyq_chapter",
                },
            }
            seen_ids[rel_key] = {"mcqs": set(), "shortQuestions": set(), "longQuestions": set()}

        g = groups[rel_key]
        if year is not None and year not in g["years"]:
            g["years"].append(year)
        set_id = str(s.get("id") or "")
        if set_id and set_id not in g["setIds"]:
            g["setIds"].append(set_id)

        for qkey in ("mcqs", "shortQuestions", "longQuestions"):
            arr = s.get(qkey)
            if not isinstance(arr, list):
                continue
            for item in arr:
                if not isinstance(item, dict):
                    continue
                qid = str(item.get("id") or "").strip()
                if qid:
                    if qid in seen_ids[rel_key][qkey]:
                        continue
                    seen_ids[rel_key][qkey].add(qid)
                item_copy = dict(item)
                if year is not None and not item_copy.get("year"):
                    item_copy["year"] = year
                if cls and cls != "general" and not item_copy.get("classId"):
                    item_copy["classId"] = cls
                g[qkey].append(item_copy)

    # Sort years & build index
    index_entries: list[dict[str, Any]] = []
    totals = {"files": 0, "mcqs": 0, "shortQuestions": 0, "longQuestions": 0}
    for rel_key in sorted(groups.keys()):
        g = groups[rel_key]
        g["years"].sort()
        entry = {
            "file": rel_key,
            "classId": g["classId"],
            "subjectId": g["subjectId"],
            "chapterId": g["chapterId"],
            "years": g["years"],
            "setCount": len(g["setIds"]),
            "mcqCount": len(g["mcqs"]),
            "shortCount": len(g["shortQuestions"]),
            "longCount": len(g["longQuestions"]),
        }
        index_entries.append(entry)
        totals["files"] += 1
        totals["mcqs"] += entry["mcqCount"]
        totals["shortQuestions"] += entry["shortCount"]
        totals["longQuestions"] += entry["longCount"]

    index_payload = {
        "schemaVersion": "2.0.0",
        "source": source_file_rel,
        "totals": totals,
        "chapters": index_entries,
    }
    return groups, index_payload


def build_revision_doc(chapter: dict[str, Any], generated_from: str) -> dict[str, Any]:
    doc: dict[str, Any] = {}
    for field in REVISION_FIELDS:
        if field in chapter:
            doc[field] = chapter[field]
    doc["meta"] = {
        "generatedFrom": generated_from,
        "schemaVersion": "2.0.0",
        "type": "revision",
    }
    return doc


def safe_move_file(src: Path, dst: Path, apply: bool, plan: list[tuple[Path, Path]]) -> None:
    if not src.exists():
        return
    if dst.exists() and dst.resolve() != src.resolve():
        raise RuntimeError(f"Collision detected: destination already exists: {dst} (source: {src})")
    plan.append((src, dst))
    if apply:
        raw = src.read_bytes()
        # Validate JSON integrity before removing source
        if src.suffix.lower() == ".json":
            json.loads(raw.decode("utf-8"))
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        if dst.stat().st_size != len(raw):
            raise RuntimeError(f"Size mismatch after copying {src} -> {dst}")
        if dst.suffix.lower() == ".json":
            json.loads(dst.read_text(encoding="utf-8"))
        src.unlink()


def remove_empty_dirs(root: Path, protected: set[Path]) -> int:
    removed = 0
    for dirpath, dirnames, filenames in os.walk(root, topdown=False):
        p = Path(dirpath)
        if p in protected:
            continue
        if not any(p.iterdir()):
            p.rmdir()
            removed += 1
    return removed


def plan_and_run(data_root: Path, apply: bool) -> int:
    notes_dir = data_root / "notes_data"
    meta_dir = data_root / "_meta"

    if not notes_dir.is_dir():
        print(f"ERROR: notes_data directory not found: {notes_dir}", file=sys.stderr)
        return 1

    # Detect if already migrated
    already_v2 = (notes_dir / "boards").is_dir() and (meta_dir / "subjects_index.json").is_file()
    if already_v2:
        print("Data appears to already be migrated to v2 (notes_data/boards/ and _meta/subjects_index.json exist).")
        return 0

    move_plan: list[tuple[Path, Path]] = []
    chapter_moves: list[tuple[Path, Path, str]] = []  # (src, dst, rel_under_notes_data)

    # 1. Chapter files: class6..class10
    for cls in ("class6", "class7", "class8", "class9", "class10"):
        cls_dir = notes_dir / cls
        if not cls_dir.is_dir():
            continue
        for f in sorted(cls_dir.rglob("*.json")):
            rel_old = str(f.relative_to(notes_dir)).replace("\\", "/")
            rel_new = map_notes_rel(rel_old)
            dst = notes_dir / rel_new
            chapter_moves.append((f, dst, rel_new))
            safe_move_file(f, dst, False, move_plan)

    # 2. class11
    cls11_dir = notes_dir / "class11"
    if cls11_dir.is_dir():
        for f in sorted(cls11_dir.rglob("*.json")):
            rel_old = str(f.relative_to(notes_dir)).replace("\\", "/")
            rel_new = map_notes_rel(rel_old)
            dst = notes_dir / rel_new
            chapter_moves.append((f, dst, rel_new))
            safe_move_file(f, dst, False, move_plan)

    # 3. Root BSEB class12 subjects + class12/{economics,history,politicalscience}
    for subj in ROOT_BSEB12_SUBJECTS:
        sdir = notes_dir / subj
        if not sdir.is_dir():
            continue
        for f in sorted(sdir.rglob("*.json")):
            rel_old = str(f.relative_to(notes_dir)).replace("\\", "/")
            rel_new = map_notes_rel(rel_old)
            dst = notes_dir / rel_new
            chapter_moves.append((f, dst, rel_new))
            safe_move_file(f, dst, False, move_plan)

    cls12_dir = notes_dir / "class12"
    if cls12_dir.is_dir():
        for f in sorted(cls12_dir.rglob("*.json")):
            rel_old = str(f.relative_to(notes_dir)).replace("\\", "/")
            rel_new = map_notes_rel(rel_old)
            dst = notes_dir / rel_new
            chapter_moves.append((f, dst, rel_new))
            safe_move_file(f, dst, False, move_plan)

    # 4. class12cbse
    cls12cb_dir = notes_dir / "class12cbse"
    if cls12cb_dir.is_dir():
        for f in sorted(cls12cb_dir.rglob("*.json")):
            rel_old = str(f.relative_to(notes_dir)).replace("\\", "/")
            rel_new = map_notes_rel(rel_old)
            dst = notes_dir / rel_new
            chapter_moves.append((f, dst, rel_new))
            safe_move_file(f, dst, False, move_plan)

    # 5. Official ebooks
    ebooks_src = notes_dir / "official_ebooks.json"
    ebooks_dst = notes_dir / "ebooks" / "official_ebooks.json"
    safe_move_file(ebooks_src, ebooks_dst, False, move_plan)

    # 6. Meta files
    subjects_src = notes_dir / "subjects_index.json"
    subjects_dst = meta_dir / "subjects_index.json"
    taxonomy_src = notes_dir / "topic_taxonomy.json"
    taxonomy_dst = meta_dir / "topic_taxonomy.json"
    safe_move_file(subjects_src, subjects_dst, False, move_plan)
    safe_move_file(taxonomy_src, taxonomy_dst, False, move_plan)

    # 7. Under10, JNVST, Competitive PYQ legacy files
    under10_src = notes_dir / "under10_pyq_sets.json"
    under10_dst = data_root / "pyq_data" / "under10" / "under10_pyq_sets.json"
    jnvst_src = notes_dir / "jnvst_pyq_sets.json"
    jnvst_dst = data_root / "pyq_data" / "under10" / "jnvst" / "jnvst_pyq_sets.json"
    comp_pyq_src = notes_dir / "competitive_pyq_sets.json"
    comp_pyq_dst = data_root / "pyq_data" / "competitive" / "olympiad_ntse" / "competitive_pyq_sets.json"
    safe_move_file(under10_src, under10_dst, False, move_plan)
    safe_move_file(jnvst_src, jnvst_dst, False, move_plan)
    safe_move_file(comp_pyq_src, comp_pyq_dst, False, move_plan)

    # 8. neet_jee_bank -> pyq_data/competitive/<exam>/<subject>/class<N>/
    nj_dir = notes_dir / "neet_jee_bank"
    nj_pack_aliases: dict[str, str] = {}
    nj_pack_names: list[str] = []
    if nj_dir.is_dir():
        for pack in sorted(nj_dir.iterdir()):
            if not pack.is_dir():
                continue
            m = NEET_JEE_PACK_RE.match(pack.name)
            if not m:
                raise RuntimeError(f"Unexpected neet_jee_bank pack name: {pack.name}")
            exam, subj, cls_num = m.groups()
            nj_pack_names.append(pack.name)
            rel_dst_dir = f"pyq_data/competitive/{exam}/{subj}/class{cls_num}"
            nj_pack_aliases[f"neet_jee_bank/{pack.name}/"] = f"{rel_dst_dir}/"
            for f in sorted(pack.rglob("*.json")):
                rel_in_pack = str(f.relative_to(pack)).replace("\\", "/")
                safe_move_file(f, data_root / rel_dst_dir / rel_in_pack, False, move_plan)

    # 9. practice_bank -> pyq_data/practice_bank/
    pb_dir = notes_dir / "practice_bank"
    if pb_dir.is_dir():
        for f in sorted(pb_dir.rglob("*.json")):
            rel_in_pb = str(f.relative_to(pb_dir)).replace("\\", "/")
            safe_move_file(f, data_root / "pyq_data" / "practice_bank" / rel_in_pb, False, move_plan)

    # 10. model_papers -> model_papers/{index.json, bseb/*.json, cbse/*.json}
    mp_dir = notes_dir / "model_papers"
    mp_file_aliases: dict[str, str] = {}
    mp_counts = {"bseb": 0, "cbse": 0}
    if mp_dir.is_dir():
        for f in sorted(mp_dir.glob("*.json")):
            if f.name == "index.json":
                safe_move_file(f, data_root / "model_papers" / "index.json", False, move_plan)
            else:
                board = "cbse" if f.stem.endswith("cb12") or f.stem.endswith("cb11") else "bseb"
                mp_counts[board] += 1
                rel_dst = f"model_papers/{board}/{f.name}"
                mp_file_aliases[f"model_papers/{f.name}"] = rel_dst
                safe_move_file(f, data_root / rel_dst, False, move_plan)

    # 11. exam_data
    for fname, rel_dst in sorted(EXAM_DATA_FILES.items()):
        safe_move_file(notes_dir / fname, data_root / rel_dst, False, move_plan)

    # Collision check across all planned destinations
    dst_seen: dict[Path, Path] = {}
    for src, dst in move_plan:
        if dst in dst_seen:
            raise RuntimeError(f"Duplicate destination collision: {dst} from {dst_seen[dst]} and {src}")
        dst_seen[dst] = src

    # Pre-check subjects_index.json updated paths
    subjects_data = read_json(subjects_src)
    expected_dsts = {dst.resolve() for _, dst in move_plan}
    updated_f_count = 0
    missing_f: list[str] = []
    class11_cbse_shared: list[str] = []
    for entry in subjects_data:
        if not isinstance(entry, dict):
            continue
        subj_id = str(entry.get("i") or "")
        for ch in entry.get("c", []):
            if not isinstance(ch, dict) or "f" not in ch:
                continue
            old_f = str(ch["f"])
            new_f = map_notes_rel(old_f)
            if subj_id.endswith("cb11") and new_f.startswith("boards/bseb/class11/"):
                if subj_id not in class11_cbse_shared:
                    class11_cbse_shared.append(subj_id)
            target_abs = (notes_dir / new_f).resolve()
            if target_abs not in expected_dsts and not target_abs.is_file():
                missing_f.append(f"{subj_id}: {old_f} -> {new_f}")
            ch["f"] = new_f
            updated_f_count += 1

    if missing_f:
        print(f"ERROR: {len(missing_f)} subjects_index.json chapter path(s) would be missing:", file=sys.stderr)
        for m in missing_f[:20]:
            print(f"  - {m}", file=sys.stderr)
        return 1

    # Dry-run summary for split PYQs
    under10_data = read_json(under10_src)
    under10_groups, under10_index = build_split_pyq_chapters(
        under10_data.get("sets", []),
        mode="class_subject",
        source_file_rel="pyq_data/under10/under10_pyq_sets.json",
    )
    jnvst_data = read_json(jnvst_src)
    jnvst_groups, jnvst_index = build_split_pyq_chapters(
        jnvst_data.get("sets", []),
        mode="class_subject",
        source_file_rel="pyq_data/under10/jnvst/jnvst_pyq_sets.json",
    )
    comp_pyq_data = read_json(comp_pyq_src)
    comp_pyq_groups, comp_pyq_index = build_split_pyq_chapters(
        comp_pyq_data.get("sets", []),
        mode="subject_chapter",
        source_file_rel="pyq_data/competitive/olympiad_ntse/competitive_pyq_sets.json",
    )

    print(f"=== AbhyasOS v2 Migration Plan ({'APPLY' if apply else 'DRY-RUN'}) ===")
    print(f"Data root: {data_root}")
    print(f"Total file moves planned: {len(move_plan)} (collisions=0)")
    print(f"  Chapter notes -> notes_data/boards/: {len(chapter_moves)}")
    print(f"  subjects_index.json updated 'f' paths: {updated_f_count} (missing=0)")
    print(f"  class11 CBSE STEM sharing BSEB files: {class11_cbse_shared}")
    print(f"  neet_jee_bank packs -> pyq_data/competitive/: {len(nj_pack_names)} ({', '.join(nj_pack_names)})")
    print(f"  model_papers -> bseb={mp_counts['bseb']}, cbse={mp_counts['cbse']}, index=1")
    print(f"  revision_data chapters to generate: {len(chapter_moves)}")
    print(f"  under10 split chapters: {under10_index['totals']}")
    print(f"  jnvst split chapters:   {jnvst_index['totals']}")
    print(f"  olympiad_ntse chapters: {comp_pyq_index['totals']}")
    print(f"  notes_data/_fixtures/:  kept in place (referenced by root Node scripts)")

    if not apply:
        print("\nDry run complete. Re-run with --apply to execute migration.")
        return 0

    # EXECUTE MOVES
    print("\nExecuting verified file moves...")
    moved_count = 0
    for src, dst in move_plan:
        raw = src.read_bytes()
        if src.suffix.lower() == ".json":
            json.loads(raw.decode("utf-8"))
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        if dst.stat().st_size != len(raw):
            raise RuntimeError(f"Size mismatch after copy: {src} -> {dst}")
        if dst.suffix.lower() == ".json":
            json.loads(dst.read_text(encoding="utf-8"))
        src.unlink()
        moved_count += 1
    print(f"Moved & verified {moved_count} files.")

    # Write updated subjects_index.json
    write_json_atomic(subjects_dst, subjects_data, compact=False)
    # Verify every 'f' exists on disk
    recheck_missing = 0
    for entry in subjects_data:
        for ch in entry.get("c", []):
            if "f" in ch and not (notes_dir / ch["f"]).is_file():
                recheck_missing += 1
    if recheck_missing:
        raise RuntimeError(f"Post-move check failed: {recheck_missing} missing chapter files in subjects_index.json")

    # Generate revision_data/
    print("Generating compact revision_data/ chapter JSONs...")
    rev_root = data_root / "revision_data"
    rev_summary: dict[str, dict[str, dict[str, int]]] = defaultdict(lambda: defaultdict(lambda: defaultdict(int)))
    rev_total_bytes = 0
    rev_source_bytes = 0
    rev_count = 0
    for _, dst, rel_new in chapter_moves:
        ch_data = read_json(dst)
        rev_source_bytes += dst.stat().st_size
        rev_doc = build_revision_doc(ch_data, f"notes_data/{rel_new}")
        rev_dst = rev_root / rel_new
        write_json_atomic(rev_dst, rev_doc, compact=True)
        rev_total_bytes += rev_dst.stat().st_size
        rev_count += 1
        parts = rel_new.split("/")  # boards/<board>/<class>/<subject>/chXX.json
        if len(parts) >= 4 and parts[0] == "boards":
            rev_summary[parts[1]][parts[2]][parts[3]] += 1

    rev_index = {
        "schemaVersion": "2.0.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalChapters": rev_count,
        "sourceBytes": rev_source_bytes,
        "revisionBytes": rev_total_bytes,
        "compressionRatio": round(rev_total_bytes / rev_source_bytes, 3) if rev_source_bytes else 0.0,
        "boards": {
            b: {c: dict(sorted(s.items())) for c, s in sorted(classes.items())}
            for b, classes in sorted(rev_summary.items())
        },
    }
    write_json_atomic(rev_root / "index.json", rev_index, compact=False)
    print(f"Generated {rev_count} revision files ({rev_source_bytes/1e6:.2f} MB -> {rev_total_bytes/1e6:.2f} MB).")

    # Write split PYQs
    print("Writing chapter-wise under10/, jnvst/, and olympiad_ntse/ PYQ splits...")
    u10_root = data_root / "pyq_data" / "under10"
    for rel_key, payload in under10_groups.items():
        write_json_atomic(u10_root / rel_key, payload, compact=False)
    write_json_atomic(u10_root / "index.json", under10_index, compact=False)

    jnvst_root = data_root / "pyq_data" / "under10" / "jnvst"
    for rel_key, payload in jnvst_groups.items():
        write_json_atomic(jnvst_root / rel_key, payload, compact=False)
    write_json_atomic(jnvst_root / "index.json", jnvst_index, compact=False)

    comp_root = data_root / "pyq_data" / "competitive" / "olympiad_ntse"
    for rel_key, payload in comp_pyq_groups.items():
        write_json_atomic(comp_root / rel_key, payload, compact=False)
    write_json_atomic(comp_root / "index.json", comp_pyq_index, compact=False)

    # Sync _meta/path_aliases.json
    aliases_path = meta_dir / "path_aliases.json"
    aliases = read_json(aliases_path)
    prefix_aliases = dict(aliases.get("prefixAliases", {}))
    file_aliases = dict(aliases.get("fileAliases", {}))
    for k, v in sorted(nj_pack_aliases.items()):
        prefix_aliases[k] = v
    for k, v in sorted(mp_file_aliases.items()):
        file_aliases[k] = v
    aliases["prefixAliases"] = dict(sorted(prefix_aliases.items(), key=lambda kv: (-len(kv[0]), kv[0])))
    aliases["fileAliases"] = dict(sorted(file_aliases.items()))
    write_json_atomic(aliases_path, aliases, compact=False)

    # Write _meta/manifest.json
    manifest = {
        "schemaVersion": "2.0.0",
        "layout": "v2",
        "migratedAt": datetime.now(timezone.utc).isoformat(),
        "counts": {
            "movedFiles": moved_count,
            "chapterNotes": len(chapter_moves),
            "subjectsIndexPathsUpdated": updated_f_count,
            "revisionChapters": rev_count,
            "revisionBytes": rev_total_bytes,
            "sourceNotesBytes": rev_source_bytes,
            "neetJeePacks": len(nj_pack_names),
            "modelPapersBseb": mp_counts["bseb"],
            "modelPapersCbse": mp_counts["cbse"],
            "under10SplitChapters": under10_index["totals"]["files"],
            "jnvstSplitChapters": jnvst_index["totals"]["files"],
            "olympiadNtseSplitChapters": comp_pyq_index["totals"]["files"],
            "prefixAliases": len(aliases["prefixAliases"]),
            "fileAliases": len(aliases["fileAliases"]),
        },
        "sharedPaths": {
            "class11CbseStem": {
                "subjects": class11_cbse_shared,
                "sharedRoot": "notes_data/boards/bseb/class11/",
                "note": "CBSE Class 11 STEM subjects share identical chapter JSON files with BSEB Class 11 without duplicating bytes on disk. CBSE-specific languages (english, hindi, urdu) live under notes_data/boards/cbse/class11/.",
            }
        },
        "retainedLegacy": [
            "notes_data/_fixtures/old-schema-chapter.json (referenced by scripts/test-contracts.mjs and scripts/migrate-old-schema.mjs)",
            "pyq_data/under10/under10_pyq_sets.json (legacy API compatibility)",
            "pyq_data/under10/jnvst/jnvst_pyq_sets.json (legacy API compatibility)",
            "pyq_data/competitive/olympiad_ntse/competitive_pyq_sets.json (legacy API compatibility)",
        ],
        "locations": {
            "chapterNotes": "notes_data/boards/",
            "ebooks": "notes_data/ebooks/official_ebooks.json",
            "revision": "revision_data/boards/",
            "under10Pyq": "pyq_data/under10/",
            "jnvstPyq": "pyq_data/under10/jnvst/",
            "competitiveBank": "pyq_data/competitive/",
            "olympiadNtsePyq": "pyq_data/competitive/olympiad_ntse/",
            "practiceBank": "pyq_data/practice_bank/",
            "modelPapers": "model_papers/",
            "examData": "exam_data/",
            "meta": "_meta/",
        },
    }
    write_json_atomic(meta_dir / "manifest.json", manifest, compact=False)

    # Remove empty legacy directories under notes_data/
    protected = {notes_dir, notes_dir / "boards", notes_dir / "ebooks", notes_dir / "_fixtures"}
    removed_dirs = remove_empty_dirs(notes_dir, protected)
    print(f"Removed {removed_dirs} empty legacy directories under notes_data/.")
    print("Migration to v2 complete!")
    return 0


def main() -> int:
    default_root = Path(__file__).resolve().parent.parent / "data"
    parser = argparse.ArgumentParser(description="Migrate AbhyasOS data/ from v1 to v2 layout.")
    parser.add_argument("--data-root", type=Path, default=default_root, help="Path to apps/php/data")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="Print plan without modifying files (default)")
    mode.add_argument("--apply", action="store_true", help="Execute migration")
    args = parser.parse_args()

    data_root = args.data_root.resolve()
    if not data_root.is_dir():
        print(f"ERROR: data root not found: {data_root}", file=sys.stderr)
        return 1

    return plan_and_run(data_root, apply=bool(args.apply))


if __name__ == "__main__":
    raise SystemExit(main())
