#!/usr/bin/env python3
"""
AbhyasOS data validator & tagging coverage auditor (Python 3 stdlib only).

Auto-detects v1 (apps/php/data/notes_data/<legacy>) vs v2
(boards/, revision_data/, pyq_data/, model_papers/, exam_data/, _meta/).
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

IGNORE_DIRS = {"cache", "logs", ".git", "__pycache__"}
AUDIT_FIELDS = ("topicId", "subTopicId", "topicCode", "marks", "year", "difficulty", "layer", "tags")

LEGACY_CHAPTER_DIRS = {
    "biology",
    "chemistry",
    "physics",
    "mathematics",
    "english",
    "hindi",
    "urdu",
    "class6",
    "class7",
    "class8",
    "class9",
    "class10",
    "class11",
    "class12",
    "class12cbse",
}


def is_present(value: Any) -> bool:
    if value is None:
        return False
    if isinstance(value, str):
        return value.strip() != ""
    if isinstance(value, (list, dict, tuple, set)):
        return len(value) > 0
    return True


def detect_layout(data_root: Path) -> str:
    v2_markers = [
        data_root / "notes_data" / "boards",
        data_root / "revision_data",
        data_root / "pyq_data",
        data_root / "model_papers",
        data_root / "exam_data",
    ]
    if any(p.exists() for p in v2_markers):
        return "v2"
    return "v1"


def iter_json_files(data_root: Path) -> list[Path]:
    files: list[Path] = []
    for path in data_root.rglob("*.json"):
        rel_parts = path.relative_to(data_root).parts
        if any(part in IGNORE_DIRS for part in rel_parts):
            continue
        files.append(path)
    files.sort()
    return files


def new_bucket() -> dict[str, Any]:
    return {
        "files": 0,
        "items": 0,
        "fieldCounts": {f: 0 for f in AUDIT_FIELDS},
        "duplicateIds": 0,
        "sampleDuplicates": [],
        "_seenIds": set(),
    }


def record_item(bucket: dict[str, Any], item: dict[str, Any], scope_id: str = "") -> None:
    bucket["items"] += 1
    for f in AUDIT_FIELDS:
        if is_present(item.get(f)):
            bucket["fieldCounts"][f] += 1
    qid = item.get("id")
    if isinstance(qid, str) and qid.strip() != "":
        key = f"{scope_id}::{qid.strip()}" if scope_id else qid.strip()
        if key in bucket["_seenIds"]:
            bucket["duplicateIds"] += 1
            if len(bucket["sampleDuplicates"]) < 5:
                bucket["sampleDuplicates"].append(key)
        else:
            bucket["_seenIds"].add(key)


def check_tags(
    item: dict[str, Any],
    allowed_tags: set[str],
    unknown_tags: Counter[str],
    context: str,
    unknown_examples: dict[str, str],
) -> None:
    tags = item.get("tags")
    if isinstance(tags, list) and tags:
        for t in tags:
            if isinstance(t, str):
                if t not in allowed_tags:
                    unknown_tags[t] += 1
                    unknown_examples.setdefault(t, context)
            else:
                unknown_tags[f"<non-str:{type(t).__name__}>"] += 1


def classify_dataset(rel: Path) -> str | None:
    parts = rel.parts
    if not parts:
        return None
    if parts[0] == "_meta":
        return None
    if parts[0] == "notes_data" and len(parts) >= 2:
        sub = parts[1]
        if sub == "_fixtures":
            return None
        if sub == "boards":
            return "chapter_notes"
        if sub in LEGACY_CHAPTER_DIRS:
            return "chapter_notes"
        if sub == "model_papers":
            return "model_papers"
        if sub == "practice_bank":
            return "practice_bank"
        if sub == "neet_jee_bank":
            return "competitive_bank"
        name = parts[-1]
        if name in ("under10_pyq_sets.json", "jnvst_pyq_sets.json"):
            return "under10_jnvst_pyq"
        if name == "competitive_pyq_sets.json":
            return "competitive_pyq_sets"
        return None
    if parts[0] == "revision_data":
        return "revision_data"
    if parts[0] == "model_papers":
        return "model_papers"
    if parts[0] == "pyq_data":
        if len(parts) >= 2 and parts[1] == "practice_bank":
            return "practice_bank"
        if len(parts) >= 2 and parts[1] == "under10":
            if parts[-1] == "index.json":
                return None
            if parts[-1] in ("under10_pyq_sets.json", "jnvst_pyq_sets.json"):
                return "under10_jnvst_pyq"
            return "under10_jnvst_chapters"
        if len(parts) >= 3 and parts[1] == "competitive" and parts[2] == "olympiad_ntse":
            if parts[-1] == "index.json":
                return None
            if parts[-1] == "competitive_pyq_sets.json":
                return "competitive_pyq_sets"
            return "competitive_pyq_chapters"
        if parts[-1] == "index.json":
            return None
        return "competitive_bank"
    if parts[0] == "exam_data":
        return "exam_data"
    return None


def validate_meta_file(path: Path, required_top_keys: tuple[str, ...]) -> tuple[dict[str, Any] | None, list[str]]:
    errors: list[str] = []
    if not path.exists():
        return None, [f"Missing metadata file: {path}"]
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        return None, [f"Invalid JSON in {path}: {exc}"]
    if not isinstance(data, dict):
        return None, [f"Expected JSON object in {path}"]
    for k in required_top_keys:
        if k not in data:
            errors.append(f"Missing required key '{k}' in {path}")
    return data, errors


def audit_data(data_root: Path) -> dict[str, Any]:
    layout = detect_layout(data_root)
    errors: list[str] = []
    warnings: list[str] = []

    meta_dir = data_root / "_meta"
    tags_reg, reg_errs = validate_meta_file(
        meta_dir / "tags_registry.json",
        ("schemaVersion", "boards", "questionTypes", "marks", "difficulties", "layers", "exams", "releaseSources", "tags", "requiredFields"),
    )
    errors.extend(reg_errs)
    allowed_tags: set[str] = set()
    if tags_reg and isinstance(tags_reg.get("tags"), list):
        allowed_tags = {t for t in tags_reg["tags"] if isinstance(t, str)}

    aliases, alias_errs = validate_meta_file(
        meta_dir / "path_aliases.json",
        ("schemaVersion", "prefixAliases", "fileAliases"),
    )
    errors.extend(alias_errs)
    if aliases:
        for section in ("prefixAliases", "fileAliases"):
            mapping = aliases.get(section)
            if not isinstance(mapping, dict):
                errors.append(f"Expected object for '{section}' in path_aliases.json")
                continue
            for src, dst in mapping.items():
                if not isinstance(src, str) or not isinstance(dst, str) or ".." in dst or "\0" in dst:
                    errors.append(f"Unsafe alias entry in {section}: {src!r} -> {dst!r}")

    json_files = iter_json_files(data_root)
    parse_errors: list[dict[str, str]] = []
    buckets: dict[str, dict[str, Any]] = defaultdict(new_bucket)
    unknown_tags: Counter[str] = Counter()
    unknown_tag_examples: dict[str, str] = {}
    parsed_count = 0

    for path in json_files:
        rel = path.relative_to(data_root)
        try:
            raw = path.read_text(encoding="utf-8")
            data = json.loads(raw)
            parsed_count += 1
        except Exception as exc:
            parse_errors.append({"file": str(rel), "error": str(exc)})
            continue

        ds = classify_dataset(rel)
        if ds is None:
            continue

        if ds == "chapter_notes" and isinstance(data, dict):
            b_mcq = buckets["chapter_notes.mcqs"]
            b_short = buckets["chapter_notes.shortQuestions"]
            b_long = buckets["chapter_notes.longQuestions"]
            b_topics = buckets["chapter_notes.ncertTopics"]
            b_mcq["files"] += 1
            b_short["files"] += 1
            b_long["files"] += 1
            b_topics["files"] += 1
            scope = str(rel)
            for key, bucket in (
                ("mcqs", b_mcq),
                ("shortQuestions", b_short),
                ("longQuestions", b_long),
                ("ncertTopics", b_topics),
            ):
                arr = data.get(key)
                if isinstance(arr, list):
                    for item in arr:
                        if isinstance(item, dict):
                            record_item(bucket, item, scope_id=scope)
                            if allowed_tags:
                                check_tags(item, allowed_tags, unknown_tags, str(rel), unknown_tag_examples)
            if allowed_tags:
                check_tags(data, allowed_tags, unknown_tags, str(rel), unknown_tag_examples)

        elif ds == "model_papers":
            if path.name == "index.json":
                continue
            b = buckets["model_papers"]
            b["files"] += 1
            papers = data if isinstance(data, list) else (data.get("papers") if isinstance(data, dict) else [])
            if isinstance(papers, list):
                for paper in papers:
                    if not isinstance(paper, dict):
                        continue
                    scope = f"{rel}::{paper.get('id', '')}"
                    if allowed_tags:
                        check_tags(paper, allowed_tags, unknown_tags, scope, unknown_tag_examples)
                    for qkey in ("mcqs", "shortQuestions", "longQuestions"):
                        arr = paper.get(qkey)
                        if isinstance(arr, list):
                            for item in arr:
                                if isinstance(item, dict):
                                    record_item(b, item, scope_id=scope)
                                    if allowed_tags:
                                        check_tags(item, allowed_tags, unknown_tags, scope, unknown_tag_examples)

        elif ds == "practice_bank" and isinstance(data, dict):
            b = buckets["practice_bank"]
            b["files"] += 1
            scope = str(rel)
            for qkey in ("mcqs", "shortQuestions", "longQuestions"):
                arr = data.get(qkey)
                if isinstance(arr, list):
                    for item in arr:
                        if isinstance(item, dict):
                            record_item(b, item, scope_id=scope)
                            if allowed_tags:
                                check_tags(item, allowed_tags, unknown_tags, scope, unknown_tag_examples)

        elif ds == "competitive_bank" and isinstance(data, dict):
            if path.name == "index.json":
                continue
            b = buckets["competitive_bank"]
            b["files"] += 1
            scope = str(rel)
            for qkey in ("mcqs", "shortQuestions", "longQuestions", "questions"):
                arr = data.get(qkey)
                if isinstance(arr, list):
                    for item in arr:
                        if isinstance(item, dict):
                            record_item(b, item, scope_id=scope)
                            if allowed_tags:
                                check_tags(item, allowed_tags, unknown_tags, scope, unknown_tag_examples)

        elif ds in ("under10_jnvst_pyq", "competitive_pyq_sets") and isinstance(data, dict):
            b = buckets[ds]
            b["files"] += 1
            sets = data.get("sets")
            if isinstance(sets, list):
                for s in sets:
                    if not isinstance(s, dict):
                        continue
                    scope = f"{rel}::{s.get('id', '')}"
                    if allowed_tags:
                        check_tags(s, allowed_tags, unknown_tags, scope, unknown_tag_examples)
                    for qkey in ("mcqs", "shortQuestions", "longQuestions", "questions"):
                        arr = s.get(qkey)
                        if isinstance(arr, list):
                            for item in arr:
                                if isinstance(item, dict):
                                    record_item(b, item, scope_id=scope)
                                    if allowed_tags:
                                        check_tags(item, allowed_tags, unknown_tags, scope, unknown_tag_examples)

        elif ds in ("under10_jnvst_chapters", "competitive_pyq_chapters") and isinstance(data, dict):
            b = buckets[ds]
            b["files"] += 1
            scope = str(rel)
            for qkey in ("mcqs", "shortQuestions", "longQuestions", "questions"):
                arr = data.get(qkey)
                if isinstance(arr, list):
                    for item in arr:
                        if isinstance(item, dict):
                            record_item(b, item, scope_id=scope)
                            if allowed_tags:
                                check_tags(item, allowed_tags, unknown_tags, scope, unknown_tag_examples)

        elif ds == "revision_data":
            if path.name == "index.json":
                continue
            b = buckets["revision_data"]
            b["files"] += 1
            scope = str(rel)
            if isinstance(data, dict):
                if allowed_tags:
                    check_tags(data, allowed_tags, unknown_tags, scope, unknown_tag_examples)
                for key in ("items", "cards", "flashcards", "formulas", "mcqs", "questions"):
                    arr = data.get(key)
                    if isinstance(arr, list):
                        for item in arr:
                            if isinstance(item, dict):
                                record_item(b, item, scope_id=scope)
                                if allowed_tags:
                                    check_tags(item, allowed_tags, unknown_tags, scope, unknown_tag_examples)
            elif isinstance(data, list):
                for item in data:
                    if isinstance(item, dict):
                        record_item(b, item, scope_id=scope)
                        if allowed_tags:
                            check_tags(item, allowed_tags, unknown_tags, scope, unknown_tag_examples)

        elif ds == "exam_data":
            b = buckets["exam_data"]
            b["files"] += 1
            b["items"] += 1

    for pe in parse_errors:
        errors.append(f"JSON parse error in {pe['file']}: {pe['error']}")

    # Verify every subjects_index.json chapter 'f' path resolves to an existing file on disk
    subjects_idx_path = (
        meta_dir / "subjects_index.json"
        if (meta_dir / "subjects_index.json").is_file()
        else data_root / "notes_data" / "subjects_index.json"
    )
    subjects_idx_checked = 0
    subjects_idx_missing: list[str] = []
    if subjects_idx_path.is_file():
        try:
            sidx = json.loads(subjects_idx_path.read_text(encoding="utf-8"))
            if isinstance(sidx, list):
                for subj in sidx:
                    if not isinstance(subj, dict):
                        continue
                    sid = str(subj.get("i") or "")
                    for ch in subj.get("c", []):
                        if isinstance(ch, dict) and isinstance(ch.get("f"), str):
                            subjects_idx_checked += 1
                            target = data_root / "notes_data" / ch["f"]
                            if not target.is_file():
                                subjects_idx_missing.append(f"{sid}: {ch['f']}")
        except Exception as exc:
            errors.append(f"Failed reading {subjects_idx_path}: {exc}")
    if subjects_idx_missing:
        errors.append(
            f"Missing {len(subjects_idx_missing)} chapter file(s) referenced in subjects_index.json "
            f"(e.g. {', '.join(subjects_idx_missing[:5])})"
        )

    for tag, count in unknown_tags.most_common():
        warnings.append(f"Unknown tag '{tag}' ({count} occurrence(s), e.g. {unknown_tag_examples.get(tag, '')})")

    datasets_out: dict[str, Any] = {}
    for name in sorted(buckets.keys()):
        b = buckets[name]
        items = b["items"]
        pcts = {
            f: round((b["fieldCounts"][f] / items) * 100.0, 1) if items > 0 else 0.0
            for f in AUDIT_FIELDS
        }
        datasets_out[name] = {
            "files": b["files"],
            "items": items,
            "fieldCounts": b["fieldCounts"],
            "fieldCoveragePct": pcts,
            "duplicateIds": b["duplicateIds"],
            "sampleDuplicates": b["sampleDuplicates"],
        }

    return {
        "dataRoot": str(data_root),
        "layout": layout,
        "jsonFilesScanned": len(json_files),
        "jsonFilesParsed": parsed_count,
        "parseErrors": parse_errors,
        "meta": {
            "tagsRegistryOk": len(reg_errs) == 0,
            "tagsCount": len(allowed_tags),
            "pathAliasesOk": len(alias_errs) == 0,
            "prefixAliasCount": len(aliases.get("prefixAliases", {})) if isinstance(aliases, dict) else 0,
            "fileAliasCount": len(aliases.get("fileAliases", {})) if isinstance(aliases, dict) else 0,
            "subjectsIndexPathsChecked": subjects_idx_checked,
            "subjectsIndexPathsMissing": len(subjects_idx_missing),
        },
        "datasets": datasets_out,
        "unknownTags": dict(unknown_tags.most_common()),
        "warnings": warnings,
        "errors": errors,
    }


def format_table(report: dict[str, Any]) -> str:
    lines: list[str] = []
    lines.append(f"AbhyasOS Data Audit | layout={report['layout']} | root={report['dataRoot']}")
    lines.append(
        f"JSON files: {report['jsonFilesParsed']}/{report['jsonFilesScanned']} valid "
        f"| parseErrors={len(report['parseErrors'])} "
        f"| tagsRegistry={'OK' if report['meta']['tagsRegistryOk'] else 'FAIL'} ({report['meta']['tagsCount']} tags) "
        f"| pathAliases={'OK' if report['meta']['pathAliasesOk'] else 'FAIL'} "
        f"({report['meta']['prefixAliasCount']} prefix, {report['meta']['fileAliasCount']} file) "
        f"| subjectsIndex={report['meta']['subjectsIndexPathsChecked'] - report['meta']['subjectsIndexPathsMissing']}/{report['meta']['subjectsIndexPathsChecked']} valid"
    )
    lines.append("")

    headers = ["Dataset", "Files", "Items", "DupID", *AUDIT_FIELDS]
    rows: list[list[str]] = []
    for name, info in report["datasets"].items():
        cov = info["fieldCoveragePct"]
        rows.append([
            name,
            str(info["files"]),
            str(info["items"]),
            str(info["duplicateIds"]),
            *[f"{cov[f]:.1f}%" for f in AUDIT_FIELDS],
        ])

    if rows:
        widths = [max(len(headers[i]), *(len(r[i]) for r in rows)) for i in range(len(headers))]
        fmt = " | ".join(
            f"{{:<{w}}}" if i == 0 else f"{{:>{w}}}" for i, w in enumerate(widths)
        )
        lines.append(fmt.format(*headers))
        lines.append("-+-".join("-" * w for w in widths))
        for r in rows:
            lines.append(fmt.format(*r))
    else:
        lines.append("(No dataset files discovered)")

    if report["warnings"]:
        lines.append("")
        lines.append(f"Warnings ({len(report['warnings'])}):")
        for w in report["warnings"][:20]:
            lines.append(f"  - {w}")
        if len(report["warnings"]) > 20:
            lines.append(f"  ... ({len(report['warnings']) - 20} more)")

    if report["errors"]:
        lines.append("")
        lines.append(f"Errors ({len(report['errors'])}):")
        for e in report["errors"]:
            lines.append(f"  - {e}")

    return "\n".join(lines)


def main() -> int:
    default_root = Path(__file__).resolve().parent.parent / "data"
    parser = argparse.ArgumentParser(description="Validate AbhyasOS JSON datasets and audit tagging coverage.")
    parser.add_argument("--data-root", type=Path, default=default_root, help="Path to apps/php/data")
    parser.add_argument("--json", action="store_true", help="Print JSON output to stdout")
    parser.add_argument("--out", type=Path, default=None, help="Write JSON report to the given path")
    args = parser.parse_args()

    data_root = args.data_root.resolve()
    if not data_root.is_dir():
        print(f"ERROR: data root not found: {data_root}", file=sys.stderr)
        return 1

    report = audit_data(data_root)
    json_text = json.dumps(report, indent=2, ensure_ascii=False)

    if args.out is not None:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json_text + "\n", encoding="utf-8")

    if args.json:
        print(json_text)
    else:
        print(format_table(report))

    return 1 if report["errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
