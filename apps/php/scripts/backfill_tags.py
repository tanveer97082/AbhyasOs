#!/usr/bin/env python3
"""
AbhyasOS Phase 3: Deterministic Tag & Metadata Backfill across all v2 datasets.

Python 3 stdlib only. Supports --dry-run (default if neither flag given) and --apply.
Strictly emits ONLY canonical tags from apps/php/data/_meta/tags_registry.json.
Never overwrites existing non-empty topicId, subTopicId, topicCode, marks,
questionType, layer, difficulty, year, or board values.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

# Stop words excluded from bilingual keyword overlap scoring
STOP_WORDS = {
    "the", "and", "for", "of", "in", "is", "to", "a", "an", "are", "with",
    "which", "what", "from", "that", "this", "by", "on", "at", "as", "be",
    "or", "not", "it", "its", "can", "will", "how", "why", "who", "when",
    "where", "following", "correct", "true", "false", "write", "explain",
    "describe", "between", "two", "one", "into", "about", "their", "has",
    "have", "was", "were", "does", "used", "using", "called", "known",
    "short", "note", "notes", "answer", "question", "questions", "mcq",
    "chapter", "unit", "class", "marks", "mark", "key", "concepts", "main",
    "major", "type", "types", "part", "example", "examples", "give",
    "state", "name", "list", "show", "find", "value", "all", "none", "both",
    # Hindi stop words
    "का", "की", "के", "में", "है", "हैं", "से", "को", "और", "एक", "या",
    "होता", "होती", "होते", "करें", "करता", "करती", "करते", "किया", "जाता",
    "लिखिए", "बताइए", "दीजिए", "कीजिए", "समझाइए", "वर्णन", "स्पष्ट",
    "निम्न", "निम्नलिखित", "कौन", "सा", "सी", "से", "क्या", "क्यों", "कब",
    "कहाँ", "कैसे", "किस", "किसका", "किसकी", "कितना", "कितनी", "तथा",
    "एवं", "पर", "भी", "नहीं", "यह", "वह", "इस", "उस", "इन", "उन", "था",
    "थी", "थे", "लिए", "साथ", "मुख्य", "प्रमुख", "अवधारणा", "अवधारणाएँ",
    "अध्याय", "इकाई", "दो", "अंतर", "उदाहरण", "सहित", "सही", "कथन", "बारे",
    "जब", "तो", "यदि", "हो", "हुआ", "हुई", "हुए", "रूप", "प्रकार", "नाम",
}

TOKEN_RE = re.compile(r"[a-z0-9]+|[\u0900-\u097f]+")
PAST_YEAR_RE = re.compile(r"\b(19\d{2}|20[0-1]\d|202[0-6])\b")
EXPECTED_2027_RE = re.compile(r"2027|expected|high[\s\-]*probabilit", re.IGNORECASE)
NUMERICAL_RE = re.compile(
    r"\bcalculate\b|find the value|\bcompute\b|m/s|m\s*s\^?-?[12]|ω|\bohm\b|\bmol\b|\bjoule\b|\bnewton\b|मान ज्ञात|गणना",
    re.IGNORECASE,
)
DIAGRAM_RE = re.compile(r"\bdiagram\b|\bfigure\b|\blabel\b|\bdraw\b|चित्र|आरेख", re.IGNORECASE)
DEFINITION_RE = re.compile(r"\bdefine\s+|what is meant by|definition of|परिभाषा|क्या समझते हैं", re.IGNORECASE)
DERIVATION_RE = re.compile(r"\bderive\s+|prove that|expression for|सिद्ध कीजिए|व्यंजक", re.IGNORECASE)
CH_FILE_RE = re.compile(r"ch-?(\d+)\.json$", re.IGNORECASE)
TOPIC_SUFFIX_RE = re.compile(r"-(\d+)-t(\d+)$", re.IGNORECASE)
CLASS_NUM_RE = re.compile(r"class(\d+)", re.IGNORECASE)
SUBJ_CLS_RE = re.compile(r"^([a-z\-]+?)(?:cb|bseb)?(\d+)$", re.IGNORECASE)

VALID_DIFFICULTIES = {"easy", "medium", "hard", "ncert"}

BASE_SUBJECT_ALIASES = {
    "maths": "mathematics",
    "math": "mathematics",
    "arithmetic": "mathematics",
    "bio": "biology",
    "phy": "physics",
    "chem": "chemistry",
    "language-hindi": "hindi",
    "language-english": "english",
    "bseb-hindi": "hindi",
    "bseb-english": "english",
    "cb-urdu": "urdu",
    "sst": "socialscience",
    "social": "socialscience",
}

QKEY_DEFAULTS = {
    "mcqs": (1, "mcq"),
    "questions": (1, "mcq"),
    "shortQuestions": (2, "short"),
    "longQuestions": (5, "long"),
}


def is_present(value: Any) -> bool:
    if value is None:
        return False
    if isinstance(value, str):
        return value.strip() != ""
    if isinstance(value, (list, dict, tuple, set)):
        return len(value) > 0
    return True


def tokenize(text: str) -> set[str]:
    if not text:
        return set()
    tokens: set[str] = set()
    for raw in TOKEN_RE.findall(text.lower()):
        if raw in STOP_WORDS:
            continue
        if len(raw) < 2:
            continue
        tokens.add(raw)
    return tokens


def extract_item_text(q: dict[str, Any]) -> str:
    parts: list[str] = []
    for key in ("question", "questionEn", "q", "explanation", "explanationEn", "chapterTitle", "chapterTitleEn"):
        val = q.get(key)
        if isinstance(val, str) and val.strip():
            parts.append(val)
    ans = q.get("answerPoints")
    if isinstance(ans, list):
        for a in ans[:4]:
            if isinstance(a, str) and a.strip():
                parts.append(a)
    return " ".join(parts)


def extract_question_only_text(q: dict[str, Any]) -> str:
    parts: list[str] = []
    for key in ("question", "questionEn", "q"):
        val = q.get(key)
        if isinstance(val, str) and val.strip():
            parts.append(val)
    return " ".join(parts)


def normalize_base_subject(subj: str) -> str:
    s = subj.strip().lower()
    for prefix in ("neet-", "jee-"):
        if s.startswith(prefix):
            s = s[len(prefix):]
    if s in BASE_SUBJECT_ALIASES:
        return BASE_SUBJECT_ALIASES[s]
    m = SUBJ_CLS_RE.match(s)
    if m:
        base = m.group(1).lower()
        return BASE_SUBJECT_ALIASES.get(base, base)
    return s


def parse_class_num(value: str | int | None) -> int | None:
    if value is None:
        return None
    if isinstance(value, int):
        return value if 1 <= value <= 12 else None
    s = str(value).strip().lower()
    m = CLASS_NUM_RE.search(s)
    if m:
        return int(m.group(1))
    m2 = SUBJ_CLS_RE.match(s)
    if m2:
        n = int(m2.group(2))
        return n if 1 <= n <= 12 else None
    if s.isdigit():
        n = int(s)
        return n if 1 <= n <= 12 else None
    return None


def parse_chapter_num(value: Any) -> int | None:
    if isinstance(value, int) and value > 0:
        return value
    if isinstance(value, str):
        m = re.search(r"\d+", value)
        if m:
            n = int(m.group(0))
            return n if n > 0 else None
    return None


def prepare_topic_entry(raw_topic: dict[str, Any]) -> dict[str, Any] | None:
    tid = str(raw_topic.get("id") or "").strip()
    if not tid:
        return None
    t_code = str(raw_topic.get("code") or "").strip()
    t_text = f"{raw_topic.get('titleEn', '')} {raw_topic.get('titleHi', '')}"
    t_tokens = tokenize(t_text)
    sub_list: list[dict[str, Any]] = []
    for raw_sub in raw_topic.get("subTopics") or []:
        if not isinstance(raw_sub, dict):
            continue
        sid = str(raw_sub.get("id") or "").strip()
        if not sid:
            continue
        s_code = str(raw_sub.get("code") or "").strip()
        s_text = f"{raw_sub.get('titleEn', '')} {raw_sub.get('titleHi', '')}"
        sub_list.append({
            "id": sid,
            "code": s_code,
            "tokens": tokenize(s_text),
        })
    return {
        "id": tid,
        "code": t_code,
        "tokens": t_tokens,
        "subTopics": sub_list,
    }


def load_topic_index(data_root: Path) -> dict[str, Any]:
    """
    Builds multi-key lookup index from all notes_data/boards/ chapters,
    _meta/subjects_index.json, and _meta/topic_taxonomy.json.
    """
    by_subj_ch: dict[tuple[str, int], list[dict[str, Any]]] = {}
    by_board_cls_base_ch: dict[tuple[str, int, str, int], list[dict[str, Any]]] = {}
    by_base_cls_ch: dict[tuple[str, int, int], list[dict[str, Any]]] = {}
    by_base_ch: dict[tuple[str, int], list[dict[str, Any]]] = {}
    by_subj_all: dict[str, list[dict[str, Any]]] = defaultdict(list)
    by_base_cls_all: dict[tuple[str, int], list[dict[str, Any]]] = defaultdict(list)
    by_base_all: dict[str, list[dict[str, Any]]] = defaultdict(list)
    by_file: dict[str, list[dict[str, Any]]] = {}

    # 1. Load all 1,054 chapter files from notes_data/boards/
    boards_root = data_root / "notes_data" / "boards"
    chapter_meta_order: list[tuple[int, str, Path, list[dict[str, Any]]]] = []
    for p in sorted(boards_root.rglob("*.json")):
        rel_parts = p.relative_to(boards_root).parts  # (board, classN, subject, chXX.json)
        if len(rel_parts) < 4:
            continue
        board_dir, cls_dir, subj_dir, fname = rel_parts[0].upper(), rel_parts[1], rel_parts[2].lower(), rel_parts[3]
        cls_num = parse_class_num(cls_dir) or 12
        base_subj = normalize_base_subject(subj_dir)
        m_ch = CH_FILE_RE.search(fname)
        ch_num = int(m_ch.group(1)) if m_ch else None

        doc = json.loads(p.read_text(encoding="utf-8"))
        if ch_num is None:
            ch_num = parse_chapter_num(doc.get("id"))
        if ch_num is None:
            continue

        raw_topics = doc.get("ncertTopics") or []
        prepared: list[dict[str, Any]] = []
        for rt in raw_topics:
            if isinstance(rt, dict):
                entry = prepare_topic_entry(rt)
                if entry:
                    prepared.append(entry)
        if not prepared:
            continue

        rel_from_notes = str(p.relative_to(data_root / "notes_data")).replace("\\", "/")
        by_file[rel_from_notes] = prepared
        by_board_cls_base_ch[(board_dir, cls_num, base_subj, ch_num)] = prepared
        # Prefer BSEB for by_base_cls_ch when both exist
        if (base_subj, cls_num, ch_num) not in by_base_cls_ch or board_dir == "BSEB":
            by_base_cls_ch[(base_subj, cls_num, ch_num)] = prepared
        chapter_meta_order.append((cls_num, board_dir, p, prepared))
        by_base_cls_all[(base_subj, cls_num)].extend(prepared)
        if len(by_base_all[base_subj]) < 200:
            by_base_all[base_subj].extend(prepared)

    # Populate by_base_ch preferring class12 BSEB, then highest class
    chapter_meta_order.sort(key=lambda x: (x[0] == 12, x[1] == "BSEB", x[0]), reverse=True)
    for cls_num, board_dir, p, prepared in chapter_meta_order:
        subj_dir = p.relative_to(boards_root).parts[2].lower()
        base_subj = normalize_base_subject(subj_dir)
        m_ch = CH_FILE_RE.search(p.name)
        ch_num = int(m_ch.group(1)) if m_ch else 1
        key = (base_subj, ch_num)
        if key not in by_base_ch:
            by_base_ch[key] = prepared

    # 2. Index via _meta/subjects_index.json
    sidx_path = data_root / "_meta" / "subjects_index.json"
    subjects_index_info: dict[str, dict[str, Any]] = {}
    if sidx_path.is_file():
        sidx = json.loads(sidx_path.read_text(encoding="utf-8"))
        for entry in sidx:
            if not isinstance(entry, dict):
                continue
            sid = str(entry.get("i") or "").strip().lower()
            if not sid:
                continue
            board = "CBSE" if ("cb11" in sid or "cb12" in sid) else "BSEB"
            cls_num = parse_class_num(sid) or 12
            base_subj = normalize_base_subject(sid)
            subjects_index_info[sid] = {"board": board, "classNum": cls_num, "baseSubject": base_subj}
            for ch in entry.get("c", []):
                if not isinstance(ch, dict):
                    continue
                ch_id = parse_chapter_num(ch.get("i"))
                rel_f = str(ch.get("f") or "").replace("\\", "/")
                if ch_id is None or not rel_f:
                    continue
                topics = by_file.get(rel_f)
                if topics:
                    by_subj_ch[(sid, ch_id)] = topics
                    by_subj_all[sid].extend(topics)

    # 3. Fallback from _meta/topic_taxonomy.json
    tax_path = data_root / "_meta" / "topic_taxonomy.json"
    if tax_path.is_file():
        tax = json.loads(tax_path.read_text(encoding="utf-8"))
        if isinstance(tax, dict):
            for subj_key, chapters in tax.items():
                base_subj = normalize_base_subject(subj_key)
                if not isinstance(chapters, dict):
                    continue
                for ch_key, raw_topics in chapters.items():
                    ch_num = parse_chapter_num(ch_key)
                    if ch_num is None or not isinstance(raw_topics, list):
                        continue
                    prepared = []
                    for rt in raw_topics:
                        if isinstance(rt, dict):
                            entry = prepare_topic_entry(rt)
                            if entry:
                                prepared.append(entry)
                    if prepared and (base_subj, ch_num) not in by_base_ch:
                        by_base_ch[(base_subj, ch_num)] = prepared

    # Combined 'science' index for under10 (physics + chemistry + biology per class)
    for cls_num in range(6, 11):
        combined: list[dict[str, Any]] = []
        for s in ("physics", "chemistry", "biology"):
            for ch_n in (1, 2):
                combined.extend(by_base_cls_ch.get((s, cls_num, ch_n), []))
        if combined:
            by_base_cls_ch[("science", cls_num, 1)] = combined
            by_base_cls_all[("science", cls_num)] = combined

    return {
        "by_subj_ch": by_subj_ch,
        "by_board_cls_base_ch": by_board_cls_base_ch,
        "by_base_cls_ch": by_base_cls_ch,
        "by_base_ch": by_base_ch,
        "by_subj_all": by_subj_all,
        "by_base_cls_all": by_base_cls_all,
        "by_base_all": by_base_all,
        "by_file": by_file,
        "subjects_index_info": subjects_index_info,
    }


def resolve_topics_for_item(
    idx: dict[str, Any],
    *,
    subject_id: str | None = None,
    board: str | None = None,
    class_num: int | None = None,
    base_subject: str | None = None,
    chapter_id: int | None = None,
    allow_subject_fallback: bool = True,
) -> list[dict[str, Any]]:
    sid = (subject_id or "").strip().lower()
    if sid.startswith("neet-"):
        sid = sid[5:]
    elif sid.startswith("jee-"):
        sid = sid[4:]

    # Derive missing hints from subject_id
    b = (board or "").strip().upper() or None
    if not b and sid:
        if "cb11" in sid or "cb12" in sid:
            b = "CBSE"
    cnum = class_num or (parse_class_num(sid) if sid else None)
    base = normalize_base_subject(base_subject or sid) if (base_subject or sid) else ""

    if chapter_id is not None:
        if sid:
            # Try exact subjectId
            t = idx["by_subj_ch"].get((sid, chapter_id))
            if t:
                return t
            # Try cb11 -> bseb11 or plain subjectId without 'cb'
            if "cb11" in sid:
                alt = sid.replace("cb11", "bseb11")
                t = idx["by_subj_ch"].get((alt, chapter_id))
                if t:
                    return t
        if b and cnum and base:
            t = idx["by_board_cls_base_ch"].get((b, cnum, base, chapter_id))
            if t:
                return t
        if cnum and base:
            t = idx["by_base_cls_ch"].get((base, cnum, chapter_id))
            if t:
                return t
        if base:
            t = idx["by_base_ch"].get((base, chapter_id))
            if t:
                return t

    if not allow_subject_fallback:
        return []

    if sid:
        t = idx["by_subj_all"].get(sid)
        if t:
            return t
        if "cb11" in sid:
            t = idx["by_subj_all"].get(sid.replace("cb11", "bseb11"))
            if t:
                return t
    if cnum and base:
        t = idx["by_base_cls_all"].get((base, cnum))
        if t:
            return t
    if base:
        t = idx["by_base_all"].get(base)
        if t:
            return t
    return []


def lookup_topic_in_list(
    topic_id: str,
    topic_code: str,
    topics_list: list[dict[str, Any]],
) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    """Finds (topic, exact_subtopic) inside topics_list by id, normalized suffix, or code."""
    if not topics_list:
        return None, None
    # 1. Exact topic id match
    for t in topics_list:
        if t["id"] == topic_id:
            if topic_code:
                for s in t["subTopics"]:
                    if s["code"] and s["code"] == topic_code:
                        return t, s
            return t, None
    # 2. Normalized suffix match (e.g., biologycb11-1-t1 -> biology11-1-t1)
    m = TOPIC_SUFFIX_RE.search(topic_id)
    if m:
        suf = f"-{m.group(1)}-t{m.group(2)}".lower()
        for t in topics_list:
            if t["id"].lower().endswith(suf):
                if topic_code:
                    for s in t["subTopics"]:
                        if s["code"] and s["code"] == topic_code:
                            return t, s
                return t, None
    # 3. Code match
    if topic_code:
        for t in topics_list:
            for s in t["subTopics"]:
                if s["code"] and s["code"] == topic_code:
                    return t, s
        # Parent topic code (e.g., 1.1.1 -> 1.1)
        code_prefix = ".".join(topic_code.split(".")[:2]) if "." in topic_code else topic_code
        for t in topics_list:
            if t["code"] and (t["code"] == topic_code or t["code"] == code_prefix):
                return t, None
    return None, None


def match_topic_and_subtopic(
    q: dict[str, Any],
    topics_list: list[dict[str, Any]],
    *,
    synthetic_prefix: str | None = None,
) -> tuple[bool, bool, bool]:
    """
    Backfills missing topicId, subTopicId, and topicCode on item `q`.
    Never overwrites existing non-empty values.
    Returns (filled_topic_id, filled_subtopic_id, filled_topic_code).
    """
    existing_tid = str(q.get("topicId") or "").strip()
    existing_sid = str(q.get("subTopicId") or "").strip()
    existing_code = str(q.get("topicCode") or "").strip()

    if existing_tid and existing_sid and existing_code:
        return False, False, False

    q_tokens = tokenize(extract_item_text(q))
    filled_tid = False
    filled_sid = False
    filled_code = False
    matched_by: str | None = None
    chosen_topic: dict[str, Any] | None = None
    chosen_sub: dict[str, Any] | None = None

    if existing_tid and not existing_sid:
        t, exact_sub = lookup_topic_in_list(existing_tid, existing_code, topics_list)
        if t is not None:
            chosen_topic = t
            if exact_sub is not None:
                chosen_sub = exact_sub
                matched_by = "subtopic-keyword"
            elif t["subTopics"]:
                best_sub = None
                best_score = 0
                if q_tokens:
                    for s in t["subTopics"]:
                        score = len(q_tokens & s["tokens"])
                        if score > best_score:
                            best_score = score
                            best_sub = s
                if best_sub is not None and best_score > 0:
                    chosen_sub = best_sub
                    matched_by = "subtopic-keyword"
                else:
                    chosen_sub = t["subTopics"][0]
                    matched_by = "topic-first-subtopic"
            if chosen_sub is not None:
                q["subTopicId"] = chosen_sub["id"]
                filled_sid = True
        else:
            # topicId is synthetic or outside NCERT topics (e.g. mental-ability-class6-t1, science-class6-t1)
            q["subTopicId"] = f"{existing_tid}-s1"
            filled_sid = True
            matched_by = "topic-first-subtopic"

    elif not existing_tid:
        if topics_list:
            best_score = 0
            best_t = None
            best_s = None
            if q_tokens:
                for t in topics_list:
                    t_overlap = len(q_tokens & t["tokens"])
                    if t["subTopics"]:
                        for s in t["subTopics"]:
                            s_overlap = len(q_tokens & s["tokens"])
                            score = s_overlap * 2 + t_overlap
                            if score > best_score:
                                best_score = score
                                best_t = t
                                best_s = s
                    else:
                        if t_overlap > best_score:
                            best_score = t_overlap
                            best_t = t
                            best_s = None
            if best_t is not None and best_score > 0:
                chosen_topic = best_t
                chosen_sub = best_s or (best_t["subTopics"][0] if best_t["subTopics"] else None)
                matched_by = "topic-keyword"
            else:
                chosen_topic = topics_list[0]
                chosen_sub = chosen_topic["subTopics"][0] if chosen_topic["subTopics"] else None
                matched_by = "chapter-first-topic"

            q["topicId"] = chosen_topic["id"]
            filled_tid = True
            if not existing_sid and chosen_sub is not None:
                q["subTopicId"] = chosen_sub["id"]
                filled_sid = True
            elif not existing_sid:
                q["subTopicId"] = f"{chosen_topic['id']}-s1"
                filled_sid = True
        elif synthetic_prefix:
            syn_tid = f"{synthetic_prefix}-t1"
            q["topicId"] = syn_tid
            filled_tid = True
            if not existing_sid:
                q["subTopicId"] = f"{syn_tid}-s1"
                filled_sid = True
            matched_by = "chapter-first-topic"

    # Set topicCode if missing
    if not existing_code:
        if chosen_topic is None and existing_tid:
            chosen_topic, chosen_sub = lookup_topic_in_list(existing_tid, existing_code, topics_list)
        code = ""
        if chosen_sub is not None and chosen_sub.get("code"):
            code = chosen_sub["code"]
        elif chosen_topic is not None and chosen_topic.get("code"):
            code = chosen_topic["code"]
        elif q.get("topicId"):
            code = "T1"
        if code:
            q["topicCode"] = code
            filled_code = True

    if (filled_tid or filled_sid) and matched_by:
        if not is_present(q.get("tagSource")):
            q["tagSource"] = "auto"
        if not is_present(q.get("autoMatchedBy")):
            q["autoMatchedBy"] = matched_by

    return filled_tid, filled_sid, filled_code


def compute_tags(
    q: dict[str, Any],
    *,
    allowed_tags: set[str],
    qkey: str | None,
    marks_val: int | None,
    layer_val: int | None,
    in_expected_2027: bool = False,
    in_revision: bool = False,
    is_model_paper: bool = False,
    exam_hint: str | None = None,
    path_hint: str = "",
) -> list[str]:
    existing_raw = q.get("tags")
    tags: set[str] = set()
    if isinstance(existing_raw, list):
        for t in existing_raw:
            if isinstance(t, str) and t in allowed_tags:
                tags.add(t)

    # Type / marks tags
    qtype = str(q.get("questionType") or "").strip().lower()
    if qkey in ("mcqs", "questions") or qtype == "mcq":
        tags.add("mcq")
    if marks_val == 2 or qkey == "shortQuestions" or qtype == "short":
        tags.add("2-marks")
    if marks_val == 5 or qkey == "longQuestions" or qtype == "long":
        tags.add("5-marks")

    source_str = str(q.get("source") or "").strip()
    source_low = source_str.lower()
    year_str = str(q.get("year") or "").strip()
    year_low = year_str.lower()
    path_low = path_hint.lower()
    exam_low = (exam_hint or str(q.get("exam") or "")).strip().lower()
    combined_meta = f"{source_low} {year_low} {exam_low}"

    # PYQ detection: 4-digit past year <= 2026 or source mentions PYQ/BSEB/CBSE/NEET/JEE/JNVST
    if (PAST_YEAR_RE.search(year_str) and "2027" not in year_str) or any(
        tok in source_low for tok in ("pyq", "bseb", "cbse", "neet", "jee", "jnvst")
    ):
        tags.add("pyq")

    # Expected 2027
    if in_expected_2027 or "2027" in year_low or "expected" in year_low:
        tags.add("expected-2027")

    # High-yield
    if "expected-2027" in tags or "high-probability" in year_low or "high-yield" in source_low or "important" in source_low or "vvi" in source_low or "vvi" in year_low:
        tags.add("high-yield")

    # Board official
    if is_model_paper or "board_official" in source_low or "official" in source_low or (
        ("bseb" in source_low or "cbse" in source_low) and "pyq" not in source_low
    ):
        tags.add("board-official")

    # NCERT / Exemplar
    if "exemplar" in combined_meta:
        tags.add("ncert-exemplar")
    if "ncert" in combined_meta:
        tags.add("ncert")

    # Foundation
    if layer_val == 1 or "under10" in path_low or "jnvst" in path_low:
        tags.add("foundation")

    # Exam tags
    if "jnvst" in path_low or "jnvst" in combined_meta:
        tags.add("jnvst")
    if "/neet/" in path_low or "neet" in exam_low or "neet" in source_low:
        tags.add("neet")
    if "/jee/" in path_low or "jee" in exam_low or "jee" in source_low:
        if "adv" in combined_meta:
            tags.add("jee-adv")
        else:
            tags.add("jee-main")
    if "olympiad" in path_low or "olympiad" in combined_meta or "ntse" in combined_meta:
        tags.add("olympiad")

    # Revision
    if in_revision:
        tags.add("revision")

    # Content-based bilingual heuristics
    q_text = extract_question_only_text(q)
    if q_text:
        if NUMERICAL_RE.search(q_text):
            tags.add("numerical")
        if DIAGRAM_RE.search(q_text):
            tags.add("diagram")
        if DEFINITION_RE.search(q_text):
            tags.add("definition")
        if DERIVATION_RE.search(q_text):
            tags.add("derivation")

    # Filter strictly against registry
    return sorted(t for t in tags if t in allowed_tags)


def backfill_item(
    q: dict[str, Any],
    *,
    qkey: str,
    topics_list: list[dict[str, Any]],
    allowed_tags: set[str],
    stats: Counter[str],
    default_layer: int,
    default_board: str,
    parent_year: Any = None,
    in_expected_2027: bool = False,
    in_revision: bool = False,
    is_model_paper: bool = False,
    exam_hint: str | None = None,
    path_hint: str = "",
    synthetic_prefix: str | None = None,
) -> bool:
    before = json.dumps(q, ensure_ascii=False, sort_keys=True)

    # 1. topicId / subTopicId / topicCode
    ft, fs, fc = match_topic_and_subtopic(q, topics_list, synthetic_prefix=synthetic_prefix)
    if ft:
        stats["topicId"] += 1
    if fs:
        stats["subTopicId"] += 1
    if fc:
        stats["topicCode"] += 1

    # 2. marks & questionType
    def_marks, def_qtype = QKEY_DEFAULTS.get(qkey, (1, "mcq"))
    if not is_present(q.get("marks")):
        q["marks"] = def_marks
        stats["marks"] += 1
    if not is_present(q.get("questionType")):
        q["questionType"] = def_qtype
        stats["questionType"] += 1

    # 3. layer
    if not is_present(q.get("layer")):
        q["layer"] = default_layer
        stats["layer"] += 1

    # 4. difficulty
    diff = q.get("difficulty")
    source_str = str(q.get("source") or "").lower()
    year_str = str(q.get("year") or "").lower()
    if not is_present(diff):
        if "ncert" in source_str or "ncert" in year_str:
            q["difficulty"] = "ncert"
        else:
            q["difficulty"] = "medium"
        stats["difficulty"] += 1

    # 5. year (inherit from parent paper/set; or "NCERT" if source mentions ncert; never fabricate numeric year)
    if not is_present(q.get("year")):
        if is_present(parent_year):
            q["year"] = parent_year
            stats["year"] += 1
        elif "ncert" in source_str:
            q["year"] = "NCERT Exemplar" if "exemplar" in source_str else "NCERT"
            stats["year"] += 1

    # 6. board
    if not is_present(q.get("board")):
        q["board"] = default_board
        stats["board"] += 1

    # 7. tags
    marks_val = q.get("marks") if isinstance(q.get("marks"), int) else def_marks
    layer_val = q.get("layer") if isinstance(q.get("layer"), int) else default_layer
    old_tags = q.get("tags")
    new_tags = compute_tags(
        q,
        allowed_tags=allowed_tags,
        qkey=qkey,
        marks_val=marks_val,
        layer_val=layer_val,
        in_expected_2027=in_expected_2027,
        in_revision=in_revision,
        is_model_paper=is_model_paper,
        exam_hint=exam_hint,
        path_hint=path_hint,
    )
    if new_tags and new_tags != old_tags:
        q["tags"] = new_tags
        stats["tags"] += 1
    elif not is_present(old_tags) and new_tags:
        q["tags"] = new_tags
        stats["tags"] += 1

    after = json.dumps(q, ensure_ascii=False, sort_keys=True)
    return after != before


def write_json_atomic(path: Path, payload: Any, *, compact: bool = True) -> None:
    if compact:
        text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    else:
        text = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def check_all_emitted_tags(obj: Any, allowed_tags: set[str], unknown: Counter[str]) -> None:
    if isinstance(obj, dict):
        tags = obj.get("tags")
        if isinstance(tags, list):
            for t in tags:
                if not isinstance(t, str) or t not in allowed_tags:
                    unknown[str(t)] += 1


def process_chapter_notes(
    data_root: Path,
    idx: dict[str, Any],
    allowed_tags: set[str],
    apply: bool,
    unknown: Counter[str],
) -> tuple[Counter[str], dict[str, dict[str, Any]]]:
    stats: Counter[str] = Counter()
    updated_chapters_for_rev: dict[str, dict[str, Any]] = {}
    boards_root = data_root / "notes_data" / "boards"

    for p in sorted(boards_root.rglob("*.json")):
        rel_from_notes = str(p.relative_to(data_root / "notes_data")).replace("\\", "/")
        parts = p.relative_to(boards_root).parts  # (board, classN, subject, chXX.json)
        board = parts[0].upper()
        cls_num = parse_class_num(parts[1]) or 12
        subj_dir = parts[2].lower()
        base_subj = normalize_base_subject(subj_dir)
        m_ch = CH_FILE_RE.search(parts[3])
        ch_num = int(m_ch.group(1)) if m_ch else 1
        layer = 1 if cls_num <= 9 else 2

        doc = json.loads(p.read_text(encoding="utf-8"))
        changed = False
        topics_list = idx["by_file"].get(rel_from_notes) or resolve_topics_for_item(
            idx, board=board, class_num=cls_num, base_subject=base_subj, chapter_id=ch_num
        )

        # Chapter-level metadata
        if not is_present(doc.get("board")):
            doc["board"] = board
            changed = True
        ch_tags = set(t for t in (doc.get("tags") or []) if isinstance(t, str) and t in allowed_tags)
        ch_tags.add("ncert")
        if layer == 1:
            ch_tags.add("foundation")
        exp = doc.get("expected2027")
        has_exp_lists = isinstance(exp, dict) and any(
            isinstance(exp.get(k), list) and len(exp.get(k)) > 0
            for k in ("mcqs", "shortQuestions", "longQuestions")
        )
        if has_exp_lists:
            ch_tags.add("expected-2027")
        new_ch_tags = sorted(t for t in ch_tags if t in allowed_tags)
        if doc.get("tags") != new_ch_tags:
            doc["tags"] = new_ch_tags
            changed = True
        check_all_emitted_tags(doc, allowed_tags, unknown)

        # Top-level question arrays
        for qkey in ("mcqs", "shortQuestions", "longQuestions"):
            arr = doc.get(qkey)
            if not isinstance(arr, list):
                continue
            for item in arr:
                if isinstance(item, dict):
                    if backfill_item(
                        item,
                        qkey=qkey,
                        topics_list=topics_list,
                        allowed_tags=allowed_tags,
                        stats=stats,
                        default_layer=layer,
                        default_board=board,
                        path_hint=rel_from_notes,
                    ):
                        changed = True
                    check_all_emitted_tags(item, allowed_tags, unknown)

        # expected2027 question arrays (guard against summary ints)
        if isinstance(exp, dict):
            for qkey in ("mcqs", "shortQuestions", "longQuestions"):
                arr = exp.get(qkey)
                if not isinstance(arr, list):
                    continue
                for item in arr:
                    if isinstance(item, dict):
                        if backfill_item(
                            item,
                            qkey=qkey,
                            topics_list=topics_list,
                            allowed_tags=allowed_tags,
                            stats=stats,
                            default_layer=layer,
                            default_board=board,
                            in_expected_2027=True,
                            path_hint=rel_from_notes,
                        ):
                            changed = True
                        check_all_emitted_tags(item, allowed_tags, unknown)

        if changed:
            stats["filesChanged"] += 1
            if apply:
                write_json_atomic(p, doc, compact=True)
        updated_chapters_for_rev[rel_from_notes] = doc

    return stats, updated_chapters_for_rev


def process_revision_data(
    data_root: Path,
    updated_chapters: dict[str, dict[str, Any]],
    allowed_tags: set[str],
    apply: bool,
    unknown: Counter[str],
) -> Counter[str]:
    stats: Counter[str] = Counter()
    rev_root = data_root / "revision_data" / "boards"

    for p in sorted(rev_root.rglob("*.json")):
        rel_from_notes = str(p.relative_to(data_root / "revision_data")).replace("\\", "/")
        src_doc = updated_chapters.get(rel_from_notes)
        rev_doc = json.loads(p.read_text(encoding="utf-8"))
        changed = False

        if src_doc is not None:
            if rev_doc.get("board") != src_doc.get("board") and is_present(src_doc.get("board")):
                rev_doc["board"] = src_doc["board"]
                changed = True
            if "expected2027" in src_doc:
                new_exp = json.loads(json.dumps(src_doc["expected2027"], ensure_ascii=False))
                if isinstance(new_exp, dict):
                    for qkey in ("mcqs", "shortQuestions", "longQuestions"):
                        arr = new_exp.get(qkey)
                        if isinstance(arr, list):
                            for item in arr:
                                if isinstance(item, dict):
                                    tset = {
                                        t for t in (item.get("tags") or [])
                                        if isinstance(t, str) and t in allowed_tags
                                    }
                                    tset.add("revision")
                                    item["tags"] = sorted(tset)
                                    stats["tags"] += 1
                                    check_all_emitted_tags(item, allowed_tags, unknown)
                if rev_doc.get("expected2027") != new_exp:
                    rev_doc["expected2027"] = new_exp
                    changed = True

            rev_tags = {
                t for t in (src_doc.get("tags") or [])
                if isinstance(t, str) and t in allowed_tags
            }
        else:
            rev_tags = {
                t for t in (rev_doc.get("tags") or [])
                if isinstance(t, str) and t in allowed_tags
            }
        rev_tags.add("revision")
        new_rev_tags = sorted(rev_tags)
        if rev_doc.get("tags") != new_rev_tags:
            rev_doc["tags"] = new_rev_tags
            stats["tags"] += 1
            changed = True
        check_all_emitted_tags(rev_doc, allowed_tags, unknown)

        if changed:
            stats["filesChanged"] += 1
            if apply:
                write_json_atomic(p, rev_doc, compact=True)

    return stats


def process_model_papers(
    data_root: Path,
    idx: dict[str, Any],
    allowed_tags: set[str],
    apply: bool,
    unknown: Counter[str],
) -> Counter[str]:
    stats: Counter[str] = Counter()
    mp_root = data_root / "model_papers"

    for p in sorted(mp_root.rglob("*.json")):
        if p.name == "index.json":
            continue
        rel = str(p.relative_to(data_root)).replace("\\", "/")
        board = "CBSE" if "cbse" in p.parts else "BSEB"
        data = json.loads(p.read_text(encoding="utf-8"))
        papers = data if isinstance(data, list) else (data.get("papers") if isinstance(data, dict) else [])
        if not isinstance(papers, list):
            continue
        changed = False

        for paper in papers:
            if not isinstance(paper, dict):
                continue
            sid = str(paper.get("subjectId") or p.stem).strip().lower()
            p_year = paper.get("year")
            if not is_present(paper.get("board")):
                paper["board"] = board
                changed = True
            if not is_present(paper.get("exam")):
                paper["exam"] = board
                changed = True
            if not is_present(paper.get("source")):
                paper["source"] = "predicted" if str(p_year) == "2027" else "board_official"
                changed = True
            p_tags = {t for t in (paper.get("tags") or []) if isinstance(t, str) and t in allowed_tags}
            p_tags.add("board-official")
            if str(p_year) == "2027":
                p_tags.add("expected-2027")
                p_tags.add("high-yield")
            new_p_tags = sorted(p_tags)
            if paper.get("tags") != new_p_tags:
                paper["tags"] = new_p_tags
                changed = True
            check_all_emitted_tags(paper, allowed_tags, unknown)

            cls_num = parse_class_num(sid) or 12
            layer = 1 if cls_num <= 9 else 2

            for qkey in ("mcqs", "shortQuestions", "longQuestions"):
                arr = paper.get(qkey)
                if not isinstance(arr, list):
                    continue
                for item in arr:
                    if not isinstance(item, dict):
                        continue
                    ch_id = parse_chapter_num(item.get("chapterId"))
                    topics_list = resolve_topics_for_item(
                        idx,
                        subject_id=sid,
                        board=board,
                        chapter_id=ch_id,
                    )
                    if backfill_item(
                        item,
                        qkey=qkey,
                        topics_list=topics_list,
                        allowed_tags=allowed_tags,
                        stats=stats,
                        default_layer=layer,
                        default_board=board,
                        parent_year=p_year,
                        is_model_paper=True,
                        exam_hint=board,
                        path_hint=rel,
                    ):
                        changed = True
                    check_all_emitted_tags(item, allowed_tags, unknown)

        if changed:
            stats["filesChanged"] += 1
            if apply:
                write_json_atomic(p, data, compact=True)

    return stats


def process_practice_bank(
    data_root: Path,
    idx: dict[str, Any],
    allowed_tags: set[str],
    apply: bool,
    unknown: Counter[str],
) -> Counter[str]:
    stats: Counter[str] = Counter()
    pb_root = data_root / "pyq_data" / "practice_bank"

    for p in sorted(pb_root.glob("*.json")):
        rel = str(p.relative_to(data_root)).replace("\\", "/")
        doc = json.loads(p.read_text(encoding="utf-8"))
        sid = str(doc.get("subjectId") or p.stem).strip().lower()
        board = "CBSE" if ("cb11" in sid or "cb12" in sid or "cb11" in p.stem or "cb12" in p.stem) else "BSEB"
        cls_num = parse_class_num(sid) or 12
        layer = 1 if cls_num <= 9 else 2
        changed = False

        for qkey in ("mcqs", "shortQuestions", "longQuestions"):
            arr = doc.get(qkey)
            if not isinstance(arr, list):
                continue
            for item in arr:
                if not isinstance(item, dict):
                    continue
                ch_id = parse_chapter_num(item.get("chapterId"))
                topics_list = resolve_topics_for_item(
                    idx,
                    subject_id=sid,
                    board=board,
                    chapter_id=ch_id,
                )
                if backfill_item(
                    item,
                    qkey=qkey,
                    topics_list=topics_list,
                    allowed_tags=allowed_tags,
                    stats=stats,
                    default_layer=layer,
                    default_board=board,
                    exam_hint=board,
                    path_hint=rel,
                ):
                    changed = True
                check_all_emitted_tags(item, allowed_tags, unknown)

        if changed:
            stats["filesChanged"] += 1
            if apply:
                write_json_atomic(p, doc, compact=True)

    return stats


def process_competitive_bank(
    data_root: Path,
    idx: dict[str, Any],
    allowed_tags: set[str],
    apply: bool,
    unknown: Counter[str],
) -> Counter[str]:
    stats: Counter[str] = Counter()
    comp_root = data_root / "pyq_data" / "competitive"

    for exam_dir_name in ("neet", "jee"):
        exam_dir = comp_root / exam_dir_name
        if not exam_dir.is_dir():
            continue
        exam_hint = "NEET" if exam_dir_name == "neet" else "JEE_MAIN"
        for p in sorted(exam_dir.rglob("*.json")):
            if p.name == "index.json":
                continue
            rel = str(p.relative_to(data_root)).replace("\\", "/")
            doc = json.loads(p.read_text(encoding="utf-8"))
            sid = str(doc.get("subjectId") or "").strip().lower()
            parts = p.relative_to(exam_dir).parts  # (subject, classN, ch-X.json | general.json)
            base_subj = normalize_base_subject(parts[0]) if parts else normalize_base_subject(sid)
            cls_num = parse_class_num(parts[1]) if len(parts) >= 2 else parse_class_num(sid)
            doc_ch_id = parse_chapter_num(doc.get("chapterId"))
            if doc_ch_id is None:
                m_ch = CH_FILE_RE.search(p.name)
                if m_ch:
                    doc_ch_id = int(m_ch.group(1))
            changed = False

            for qkey in ("mcqs", "shortQuestions", "longQuestions", "questions"):
                arr = doc.get(qkey)
                if not isinstance(arr, list):
                    continue
                for item in arr:
                    if not isinstance(item, dict):
                        continue
                    ch_id = parse_chapter_num(item.get("chapterId")) or doc_ch_id
                    topics_list = resolve_topics_for_item(
                        idx,
                        subject_id=sid,
                        class_num=cls_num,
                        base_subject=base_subj,
                        chapter_id=ch_id,
                    )
                    if backfill_item(
                        item,
                        qkey=qkey,
                        topics_list=topics_list,
                        allowed_tags=allowed_tags,
                        stats=stats,
                        default_layer=3,
                        default_board="ALL",
                        exam_hint=exam_hint,
                        path_hint=rel,
                    ):
                        changed = True
                    check_all_emitted_tags(item, allowed_tags, unknown)

            if changed:
                stats["filesChanged"] += 1
                if apply:
                    write_json_atomic(p, doc, compact=True)

    return stats


def process_pyq_sets_and_splits(
    data_root: Path,
    idx: dict[str, Any],
    allowed_tags: set[str],
    apply: bool,
    unknown: Counter[str],
    *,
    sets_rel: str,
    split_dir_rel: str,
    default_layer: int,
    default_exam: str,
    base_tag: str,
) -> Counter[str]:
    stats: Counter[str] = Counter()
    sets_path = data_root / sets_rel
    split_dir = data_root / split_dir_rel
    if not sets_path.is_file():
        return stats

    doc = json.loads(sets_path.read_text(encoding="utf-8"))
    sets = doc.get("sets") or []
    changed_sets = False
    updated_items_by_key: dict[tuple[str, str], dict[str, Any]] = {}

    for s in sets:
        if not isinstance(s, dict):
            continue
        cls_str = str(s.get("classId") or "").strip().lower()
        if not cls_str:
            m = re.search(r"class[\s_\-]?(\d+)", f"{s.get('id', '')} {s.get('title', '')}", re.IGNORECASE)
            cls_str = f"class{m.group(1)}" if m else ""
        cls_num = parse_class_num(cls_str) or (11 if default_layer == 3 else 6)
        subj = str(s.get("subjectId") or "").strip().lower()
        base_subj = normalize_base_subject(subj)
        ch_id = parse_chapter_num(s.get("chapterId")) or 1
        s_year = s.get("year")

        # Set-level metadata
        if not is_present(s.get("board")):
            s["board"] = "ALL"
            changed_sets = True
        if not is_present(s.get("exam")):
            s["exam"] = default_exam
            changed_sets = True
        stags = {t for t in (s.get("tags") or []) if isinstance(t, str) and t in allowed_tags}
        stags.add(base_tag)
        if default_layer == 1:
            stags.add("foundation")
        if PAST_YEAR_RE.search(str(s_year or "")):
            stags.add("pyq")
        new_stags = sorted(stags)
        if s.get("tags") != new_stags:
            s["tags"] = new_stags
            changed_sets = True
        check_all_emitted_tags(s, allowed_tags, unknown)

        # Resolve topics (mental-ability has no NCERT subject -> synthetic prefix)
        topics_list: list[dict[str, Any]] = []
        syn_prefix: str | None = None
        if base_subj == "mental-ability":
            syn_prefix = f"mental-ability-class{cls_num}"
        else:
            topics_list = resolve_topics_for_item(
                idx,
                class_num=cls_num,
                base_subject=base_subj,
                chapter_id=ch_id,
            )
            if not topics_list:
                syn_prefix = f"{subj or base_subj}-class{cls_num}"

        for qkey in ("mcqs", "shortQuestions", "longQuestions", "questions"):
            arr = s.get(qkey)
            if not isinstance(arr, list):
                continue
            for item in arr:
                if not isinstance(item, dict):
                    continue
                item_ch = parse_chapter_num(item.get("chapterId")) or ch_id
                item_topics = topics_list
                if item_ch != ch_id and base_subj != "mental-ability":
                    alt = resolve_topics_for_item(
                        idx,
                        class_num=cls_num,
                        base_subject=base_subj,
                        chapter_id=item_ch,
                    )
                    if alt:
                        item_topics = alt
                if backfill_item(
                    item,
                    qkey=qkey,
                    topics_list=item_topics,
                    allowed_tags=allowed_tags,
                    stats=stats,
                    default_layer=default_layer,
                    default_board="ALL",
                    parent_year=s_year,
                    exam_hint=default_exam,
                    path_hint=sets_rel,
                    synthetic_prefix=syn_prefix,
                ):
                    changed_sets = True
                check_all_emitted_tags(item, allowed_tags, unknown)
                qid = str(item.get("id") or "").strip()
                if qid:
                    updated_items_by_key[(qkey, qid)] = item

    if changed_sets:
        stats["filesChanged"] += 1
        if apply:
            write_json_atomic(sets_path, doc, compact=False)

    # Sync chapter-wise split files so they stay 100% identical with parent sets
    if split_dir.is_dir():
        for p in sorted(split_dir.rglob("*.json")):
            if p == sets_path or p.name == "index.json":
                continue
            # Avoid under10 walking into jnvst/
            if sets_rel.endswith("under10_pyq_sets.json") and "jnvst" in p.parts:
                continue
            rel = str(p.relative_to(data_root)).replace("\\", "/")
            sdoc = json.loads(p.read_text(encoding="utf-8"))
            changed_split = False
            cls_num = parse_class_num(sdoc.get("classId")) or (11 if default_layer == 3 else 6)
            subj = str(sdoc.get("subjectId") or "").strip().lower()
            base_subj = normalize_base_subject(subj)
            ch_id = parse_chapter_num(sdoc.get("chapterId")) or 1
            syn_prefix = f"mental-ability-class{cls_num}" if base_subj == "mental-ability" else f"{subj or base_subj}-class{cls_num}"
            topics_list = [] if base_subj == "mental-ability" else resolve_topics_for_item(
                idx, class_num=cls_num, base_subject=base_subj, chapter_id=ch_id
            )

            for qkey in ("mcqs", "shortQuestions", "longQuestions", "questions"):
                arr = sdoc.get(qkey)
                if not isinstance(arr, list):
                    continue
                for i, item in enumerate(arr):
                    if not isinstance(item, dict):
                        continue
                    qid = str(item.get("id") or "").strip()
                    synced = updated_items_by_key.get((qkey, qid))
                    if synced is not None:
                        new_item = dict(synced)
                        if is_present(item.get("classId")) and not is_present(new_item.get("classId")):
                            new_item["classId"] = item["classId"]
                        if new_item != item:
                            arr[i] = new_item
                            changed_split = True
                            stats["splitSynced"] += 1
                    else:
                        if backfill_item(
                            item,
                            qkey=qkey,
                            topics_list=topics_list,
                            allowed_tags=allowed_tags,
                            stats=stats,
                            default_layer=default_layer,
                            default_board="ALL",
                            exam_hint=default_exam,
                            path_hint=rel,
                            synthetic_prefix=syn_prefix,
                        ):
                            changed_split = True
                    check_all_emitted_tags(arr[i], allowed_tags, unknown)

            if changed_split:
                stats["splitFilesChanged"] += 1
                if apply:
                    write_json_atomic(p, sdoc, compact=False)

    return stats


def print_summary(name: str, stats: Counter[str]) -> None:
    print(
        f"  {name:24s} | files={stats['filesChanged']:4d}"
        f" | topicId={stats['topicId']:5d}"
        f" | subTopicId={stats['subTopicId']:5d}"
        f" | topicCode={stats['topicCode']:5d}"
        f" | marks={stats['marks']:5d}"
        f" | diff={stats['difficulty']:5d}"
        f" | layer={stats['layer']:5d}"
        f" | year={stats['year']:5d}"
        f" | tags={stats['tags']:5d}"
    )


def main() -> int:
    default_root = Path(__file__).resolve().parent.parent / "data"
    parser = argparse.ArgumentParser(description="Deterministic Phase 3 tag & metadata backfill for AbhyasOS v2 datasets.")
    parser.add_argument("--data-root", type=Path, default=default_root, help="Path to apps/php/data")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="Compute stats without modifying files (default)")
    mode.add_argument("--apply", action="store_true", help="Write updated JSON files atomically")
    args = parser.parse_args()

    apply = bool(args.apply)
    data_root = args.data_root.resolve()
    reg_path = data_root / "_meta" / "tags_registry.json"
    if not reg_path.is_file():
        print(f"ERROR: missing tags registry: {reg_path}", file=sys.stderr)
        return 1

    registry = json.loads(reg_path.read_text(encoding="utf-8"))
    allowed_tags = {t for t in registry.get("tags", []) if isinstance(t, str)}
    if not allowed_tags:
        print("ERROR: tags_registry.json has empty 'tags' list", file=sys.stderr)
        return 1

    print(f"AbhyasOS Phase 3 Tag Backfill | mode={'APPLY' if apply else 'DRY-RUN'} | allowedTags={len(allowed_tags)}")
    print("Building bilingual ncertTopics index...")
    idx = load_topic_index(data_root)
    print(
        f"  indexed files={len(idx['by_file'])}, by_subj_ch={len(idx['by_subj_ch'])}, "
        f"by_board_cls_base_ch={len(idx['by_board_cls_base_ch'])}, by_base_ch={len(idx['by_base_ch'])}"
    )

    unknown: Counter[str] = Counter()
    print("\nProcessing datasets:")

    cn_stats, updated_chapters = process_chapter_notes(data_root, idx, allowed_tags, apply, unknown)
    print_summary("notes_data/boards", cn_stats)

    rev_stats = process_revision_data(data_root, updated_chapters, allowed_tags, apply, unknown)
    print_summary("revision_data/boards", rev_stats)

    mp_stats = process_model_papers(data_root, idx, allowed_tags, apply, unknown)
    print_summary("model_papers", mp_stats)

    pb_stats = process_practice_bank(data_root, idx, allowed_tags, apply, unknown)
    print_summary("pyq_data/practice_bank", pb_stats)

    cb_stats = process_competitive_bank(data_root, idx, allowed_tags, apply, unknown)
    print_summary("competitive/{neet,jee}", cb_stats)

    u10_stats = process_pyq_sets_and_splits(
        data_root, idx, allowed_tags, apply, unknown,
        sets_rel="pyq_data/under10/under10_pyq_sets.json",
        split_dir_rel="pyq_data/under10",
        default_layer=1,
        default_exam="UNDER10",
        base_tag="olympiad",
    )
    print_summary("under10 (+splits)", u10_stats)
    print(f"    -> splitFilesChanged={u10_stats['splitFilesChanged']}, splitItemsSynced={u10_stats['splitSynced']}")

    jnv_stats = process_pyq_sets_and_splits(
        data_root, idx, allowed_tags, apply, unknown,
        sets_rel="pyq_data/under10/jnvst/jnvst_pyq_sets.json",
        split_dir_rel="pyq_data/under10/jnvst",
        default_layer=1,
        default_exam="JNVST",
        base_tag="jnvst",
    )
    print_summary("jnvst (+splits)", jnv_stats)
    print(f"    -> splitFilesChanged={jnv_stats['splitFilesChanged']}, splitItemsSynced={jnv_stats['splitSynced']}")

    oly_stats = process_pyq_sets_and_splits(
        data_root, idx, allowed_tags, apply, unknown,
        sets_rel="pyq_data/competitive/olympiad_ntse/competitive_pyq_sets.json",
        split_dir_rel="pyq_data/competitive/olympiad_ntse",
        default_layer=3,
        default_exam="OLYMPIAD",
        base_tag="olympiad",
    )
    print_summary("olympiad_ntse (+splits)", oly_stats)
    print(f"    -> splitFilesChanged={oly_stats['splitFilesChanged']}, splitItemsSynced={oly_stats['splitSynced']}")

    print(f"\nUnknown tags emitted: {sum(unknown.values())} {dict(unknown) if unknown else ''}")
    if unknown:
        print("ERROR: emitted unknown tags outside tags_registry.json!", file=sys.stderr)
        return 1

    if not apply:
        print("Dry run complete. Re-run with --apply to write changes.")
    else:
        print("Apply complete.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
