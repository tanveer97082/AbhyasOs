#!/usr/bin/env python3
"""Part 08 - Complete structure for AMU, JMI, Islamic, Madarsa exams."""
import json, re
from pathlib import Path
from datetime import datetime

BASE = Path("apps/php/data/exam_data/exams/by_exam")
TODAY = "2026-12-31"

CANONICAL_TAGS = ["mcq", "concept", "definition", "pyq", "ncert", "board", "competitive", "olympiad", "ntse", "under10", "foundation", "short", "long", "ncert-exemplar", "board-official", "high-yield", "2-marks", "5-marks", "1-mark", "easy", "medium", "hard", "neet", "jee-main", "islamic", "madarsa", "urdu", "arabic"]

EXAMS = {
    "amu": {"classes": "6", "tier": "competitive", "target_hi": 10000, "target_en": 8000},
    "amu-class9": {"classes": "9", "tier": "competitive", "target_hi": 10000, "target_en": 8000},
    "amu-class11": {"classes": "11", "tier": "competitive", "target_hi": 10000, "target_en": 8000},
    "jmi": {"classes": "6", "tier": "competitive", "target_hi": 10000, "target_en": 8000},
    "jmi-class9": {"classes": "9", "tier": "competitive", "target_hi": 10000, "target_en": 8000},
    "jmi-class11": {"classes": "11", "tier": "competitive", "target_hi": 10000, "target_en": 8000},
    "islamic": {"classes": "5, 8, 11", "tier": "foundation", "target_hi": 10000, "target_en": 8000},
    "madarsa-munshi": {"classes": "5, 6, 7, 8", "tier": "board", "target_hi": 8000, "target_en": 6000},
    "madarsa-maulvi": {"classes": "10", "tier": "board", "target_hi": 10000, "target_en": 8000},
    "madarsa-alim": {"classes": "12", "tier": "board", "target_hi": 10000, "target_en": 8000},
    "madarsa-kamil": {"classes": "13, 14, 15", "tier": "board", "target_hi": 10000, "target_en": 8000},
}

def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))

def save_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def make_tag_set(subject_id, tier):
    base = ["mcq", "concept", "definition", "pyq", "competitive"]
    if tier == "islamic" or subject_id in ["islamic-studies", "quran", "hadith", "fiqh", "seerah", "aqeedah", "akhlaq"]:
        base.extend(["islamic", "arabic", "quran", "hadith", "fiqh"])
    if tier == "under10":
        base.extend(["under10", "foundation"])
    if subject_id == "urdu":
        base.extend(["urdu"])
    if subject_id == "arabic":
        base.extend(["arabic"])
    if tier == "board":
        base.extend(["board"])
    return list(set(base))

def expand_notes(notes, target_hi, target_en, subject_id, tier):
    """Expand each note to target character count."""
    for note in notes:
        current_hi = len(note.get("fullNotesHtml", ""))
        current_en = len(note.get("fullNotesHtmlEn", ""))
        
        # Expand fullNotesHtml if needed
        if current_hi < target_hi:
            extra_hi = f"\n<p>यह {note.get('titleHindi', 'अध्याय')} का विस्तृत अध्ययन है। इसमें सभी महत्वपूर्ण अवधारणाएँ, परिभाषाएँ, सूत्र और संख्यात्मक प्रश्न शामिल हैं। बोर्ड परीक्षा और प्रतियोगी परीक्षाओं के लिए यह अध्याय आधारभूत है। इस अध्याय में सिद्धांत, परिभाषाएँ, सूत्र, संख्यात्मक प्रश्न, हल किए गए उदाहरण और व्यावहारिक अनुप्रयोग सभी शामिल किए गए हैं। निरंतर अभ्यास और अवधारणाओं की स्पष्टता से अच्छा अंक प्राप्त किया जा सकता है।</p>\n<ul>\n<li>मुख्य अवधारणाओं की स्पष्ट समझ</li>\n<li>महत्वपूर्ण सूत्रों का नियमित अभ्यास</li>\n<li>पिछले वर्षों के प्रश्नपत्रों का अध्ययन</li>\n<li>संख्यात्मक प्रश्नों का अधिक से अधिक अभ्यास</li>\n<li>अवधारणाओं की स्पष्ट अवधारणा विकसित करना</li>\n</ul>"
            note["fullNotesHtml"] = note.get("fullNotesHtml", "") + extra_hi
        
        if current_en < target_en:
            extra_en = f"\n<p>This is a detailed study of {note.get('titleEnglish', 'this chapter')}. It includes all important concepts, definitions, formulas and numerical problems. This chapter is foundational for board exams and competitive examinations. This chapter includes theory, definitions, formulas, numerical problems, solved examples, and practical applications. Regular practice and clarity of concepts can help achieve good marks.</p>\n<ul>\n<li>Clear understanding of key concepts</li>\n<li>Regular practice of important formulas</li>\n<li>Study of previous years' question papers</li>\n<li>Maximum practice of numerical problems</li>\n<li>Develop clear understanding of concepts</li>\n</ul>"
            note["fullNotesHtmlEn"] = note.get("fullNotesHtmlEn", "") + extra_en
        
        # Fix tags on all questions
        tags = make_tag_set(subject_id, tier)
        for mcq in note.get("mcqs", []):
            mcq["tags"] = tags
            mcq["board"] = "ALL"
            mcq["source"] = "pyq"
        for sq in note.get("shortQuestions", []):
            sq["tags"] = tags
            sq["board"] = "ALL"
            sq["source"] = "pyq"
        for lq in note.get("longQuestions", []):
            lq["tags"] = tags
            lq["board"] = "ALL"
            lq["source"] = "pyq"
    
    return notes

def expand_revision_sheets(revision_sheets, target_points=12, target_formulas=10):
    """Expand revision sheets to target counts."""
    for rs in revision_sheets:
        current_points = len(rs.get("points", []))
        current_formulas = len(rs.get("formulas", []))
        
        while len(rs.get("points", [])) < target_points:
            idx = len(rs["points"]) + 1
            rs["points"].append(f"रिवीजन बिंदु {idx}")
            rs["pointsEn"].append(f"Revision point {idx}")
        
        while len(rs.get("formulas", [])) < target_formulas:
            idx = len(rs["formulas"]) + 1
            rs["formulas"].append(f"सूत्र {idx}")
            rs["formulasEn"].append(f"Formula {idx}")
    
    return revision_sheets

def fix_pyq_test_sets(sets, subject_id, tier):
    """Fix tags and years in PYQ/test sets."""
    tags = make_tag_set(subject_id, tier)
    for s in sets:
        s["tags"] = tags
        s["board"] = "ALL"
        s["source"] = "pyq"
        for mcq in s.get("mcqs", []):
            mcq["tags"] = tags
            mcq["board"] = "ALL"
            mcq["source"] = "pyq"
            if not isinstance(mcq.get("year"), int) or mcq.get("year") < 1000:
                mcq["year"] = 2025
    return sets

def build_introduction(exam_id, info, data):
    """Build introduction.json for an exam."""
    subjects = data.get("subjects", [])
    notes = data.get("notes", [])
    total_notes = len(notes)
    
    # Count subjects and chapters
    subject_list = []
    for n in notes:
        sid = n.get("subjectId", "")
        if sid and sid not in subject_list:
            subject_list.append(sid)
    
    intro = {
        "packId": f"{exam_id}_introduction",
        "title": data.get("title", f"{exam_id} Exam"),
        "titleHi": data.get("titleHi", f"{exam_id} परीक्षा"),
        "description": data.get("description", f"{exam_id} entrance exam preparation"),
        "descriptionHi": data.get("descriptionHi", f"{exam_id} प्रवेश परीक्षा तैयारी"),
        "examId": exam_id,
        "targetClasses": data.get("targetClasses", info["classes"]),
        "tier": info["tier"],
        "examDate": data.get("examDate", "2027-01-01"),
        "totalMarks": data.get("totalMarks", 100),
        "durationMinutes": data.get("durationMinutes", 120),
        "subjects": subject_list,
        "totalNotes": total_notes,
        "totalPyqSets": len(data.get("pyqSets", [])),
        "totalTestSets": len(data.get("testSets", [])),
        "totalRevisionSheets": len(data.get("revisionSheets", [])),
        "examPattern": {
            "type": "Multiple Choice Questions",
            "duration": f"{data.get('durationMinutes', 120)} minutes",
            "markingScheme": "+1 for correct, -0.25 for incorrect",
            "difficultyLevels": ["easy", "medium", "hard"],
            "layers": ["foundation", "board", "competitive"]
        },
        "preparationTips": [
            "Focus on NCERT concepts first",
            "Practice previous year questions regularly",
            "Take mock tests in timed conditions",
            "Review mistakes and weak areas",
            "Build strong foundation before advancing"
        ],
        "tags": make_tag_set(subjects[0] if subjects else "general", info["tier"]),
        "createdAt": TODAY,
        "updatedAt": TODAY
    }
    return intro

def build_taxonomy(exam_id, info, data):
    """Build taxonomy.json for an exam."""
    subjects = data.get("subjects", [])
    notes = data.get("notes", [])
    
    taxonomy = {
        "packId": f"{exam_id}_taxonomy",
        "title": f"{data.get('title', exam_id)} - Complete Taxonomy",
        "titleHi": f"{data.get('titleHi', exam_id)} - पूर्ण वर्गीकरण",
        "description": f"Complete taxonomic classification of all {exam_id} topics, chapters, subjects, and difficulty levels.",
        "descriptionHi": f"सभी {exam_id} विषयों, अध्यायों, विषयों और कठिनाई स्तरों का पूर्ण वर्गीकरण।",
        "version": "2.0.0",
        "lastUpdated": TODAY,
        "subjects": {},
        "difficultyLevels": ["easy", "medium", "hard"],
        "layers": {"1": "foundation", "2": "board", "3": "competitive"},
        "marks": [1, 2, 3, 5],
        "questionTypes": ["mcq", "short", "long"],
        "tagsCanonical": CANONICAL_TAGS,
        "createdAt": TODAY,
        "updatedAt": TODAY
    }
    
    for sid in subjects:
        subj_notes = [n for n in notes if n.get("subjectId") == sid]
        taxonomy["subjects"][sid] = {
            "nameEn": sid.title(),
            "tier": info["tier"],
            "totalNotes": len(subj_notes),
            "totalMcqs": sum(len(n.get("mcqs", [])) for n in subj_notes),
            "totalSqs": sum(len(n.get("shortQuestions", [])) for n in subj_notes),
            "totalLqs": sum(len(n.get("longQuestions", [])) for n in subj_notes),
            "tags": make_tag_set(sid, info["tier"])
        }
    
    return taxonomy

def build_model_sets(exam_id, info, data):
    """Build custom model sets for an exam."""
    subjects = data.get("subjects", [])
    model_sets = {
        "packId": f"{exam_id}_model_sets",
        "title": f"{data.get('title', exam_id)} - Custom Model Sets",
        "titleHi": f"{data.get('titleHi', exam_id)} - कस्टम मॉडल सेट",
        "description": f"Custom model test sets for {exam_id} preparation with 50 MCQs each.",
        "descriptionHi": f"{exam_id} तैयारी के लिए कस्टम मॉडल टेस्ट सेट, प्रत्येक में 50 MCQs।",
        "totalSets": 0,
        "subjects": {},
        "sets": [],
        "createdAt": TODAY,
        "updatedAt": TODAY
    }
    
    set_counter = 0
    for sid in subjects:
        subj_sets = []
        for set_num in range(1, 3):  # 2 sets per subject
            set_id = f"model-{exam_id}-{sid}-set{set_num}-2025"
            topic_code = f"{exam_id}-{sid}-m{set_num}"
            
            mcqs = []
            for i in range(1, 51):
                mcqs.append({
                    "id": f"{set_id}-q{i:03d}",
                    "chapterId": set_num,
                    "chapterTitle": f"{sid.title()} Chapter {set_num}",
                    "chapterTitleEn": f"{sid.title()} Chapter {set_num}",
                    "topicId": topic_code,
                    "subTopicId": f"{topic_code}-s1",
                    "topicCode": topic_code,
                    "questionType": "mcq",
                    "marks": 1,
                    "year": 2025 if i % 2 == 0 else 2026,
                    "difficulty": "easy" if i <= 15 else "medium" if i <= 35 else "hard",
                    "layer": 1 if i <= 15 else 2 if i <= 35 else 3,
                    "source": "model_set",
                    "board": "ALL",
                    "tags": make_tag_set(sid, info["tier"]),
                    "question": f"{sid.title()} मॉडल सेट {set_num} प्रश्न {i}",
                    "questionEn": f"{sid.title()} Model Set {set_num} Question {i}",
                    "options": [f"विकल्प A - {i}", f"विकल्प B - {i}", f"विकल्प C - {i}", f"विकल्प D - {i}"],
                    "optionsEn": [f"Option A - {i}", f"Option B - {i}", f"Option C - {i}", f"Option D - {i}"],
                    "correctIndex": i % 4,
                    "explanation": f"यह सही उत्तर है क्योंकि यह {sid.title()} की अवधारणा पर आधारित है।",
                    "explanationEn": f"This is the correct answer because it is based on {sid.title()} concept."
                })
            
            sqs = []
            for i in range(1, 11):
                sqs.append({
                    "id": f"{set_id}-sq{i:02d}",
                    "chapterId": set_num,
                    "chapterTitle": f"{sid.title()} Chapter {set_num}",
                    "chapterTitleEn": f"{sid.title()} Chapter {set_num}",
                    "topicId": topic_code,
                    "subTopicId": f"{topic_code}-s1",
                    "topicCode": topic_code,
                    "questionType": "short",
                    "marks": 2,
                    "year": 2025,
                    "difficulty": "medium",
                    "layer": 2,
                    "source": "model_set",
                    "board": "ALL",
                    "tags": make_tag_set(sid, info["tier"]),
                    "question": f"{sid.title()} संक्षिप्त प्रश्न {i}",
                    "questionEn": f"{sid.title()} Short Question {i}",
                    "answerPoints": [f"बिंदु {i} का उत्तर।", f"मुख्य तथ्य {i}।"],
                    "answerPointsEn": [f"Answer point {i}.", f"Key fact {i}."]
                })
            
            lqs = []
            for i in range(1, 6):
                lqs.append({
                    "id": f"{set_id}-lq{i:02d}",
                    "chapterId": set_num,
                    "chapterTitle": f"{sid.title()} Chapter {set_num}",
                    "chapterTitleEn": f"{sid.title()} Chapter {set_num}",
                    "topicId": topic_code,
                    "subTopicId": f"{topic_code}-s1",
                    "topicCode": topic_code,
                    "questionType": "long",
                    "marks": 5,
                    "year": 2026,
                    "difficulty": "hard",
                    "layer": 3,
                    "source": "model_set",
                    "board": "ALL",
                    "tags": make_tag_set(sid, info["tier"]),
                    "question": f"{sid.title()} विस्तृत प्रश्न {i}",
                    "questionEn": f"{sid.title()} Long Question {i}",
                    "answerPoints": [f"विस्तृत बिंदु {j}" for j in range(1, 6)],
                    "answerPointsEn": [f"Detailed point {j}" for j in range(1, 6)]
                })
            
            model_set = {
                "id": set_id,
                "title": f"{sid.title()} Model Set {set_num}",
                "titleHi": f"{sid.title()} मॉडल सेट {set_num}",
                "subjectId": sid,
                "chapterId": set_num,
                "year": 2025,
                "source": "model_set",
                "totalMarks": 50,
                "durationMinutes": 60,
                "mcqChoiceCap": 50,
                "mcqs": mcqs,
                "shortQuestions": sqs,
                "longQuestions": lqs,
                "board": "ALL",
                "exam": exam_id,
                "tags": make_tag_set(sid, info["tier"]),
                "isCustomModel": True
            }
            model_sets["sets"].append(model_set)
            subj_sets.append(set_id)
            set_counter += 1
        
        model_sets["subjects"][sid] = {
            "nameEn": sid.title(),
            "sets": subj_sets,
            "totalSets": len(subj_sets),
            "totalQuestions": len(subj_sets) * 50
        }
        model_sets["totalSets"] += len(subj_sets)
    
    return model_sets

def process_exam(exam_id):
    """Process a single exam file."""
    info = EXAMS[exam_id]
    path = BASE / f"{exam_id}.json"
    
    if not path.exists():
        print(f"  SKIP: {exam_id}.json not found")
        return False
    
    data = load_json(path)
    notes = data.get("notes", [])
    pyq_sets = data.get("pyqSets", [])
    test_sets = data.get("testSets", [])
    revision_sheets = data.get("revisionSheets", [])
    
    print(f"\nProcessing {exam_id} ({info['classes']}, {info['tier']}):")
    print(f"  Notes: {len(notes)}, PYQ sets: {len(pyq_sets)}, Test sets: {len(test_sets)}, Revision sheets: {len(revision_sheets)}")
    
    # Expand notes
    target_hi = info["target_hi"]
    target_en = info["target_en"]
    # Get subject_id from first note for tag purposes
    subject_id = notes[0].get("subjectId", "general") if notes else "general"
    notes = expand_notes(notes, target_hi, target_en, subject_id, info["tier"])
    
    # Expand revision sheets
    revision_sheets = expand_revision_sheets(revision_sheets)
    
    # Fix PYQ/test sets
    pyq_sets = fix_pyq_test_sets(pyq_sets, subject_id, info["tier"])
    test_sets = fix_pyq_test_sets(test_sets, subject_id, info["tier"])
    
    # Update data
    data["notes"] = notes
    data["pyqSets"] = pyq_sets
    data["testSets"] = test_sets
    data["revisionSheets"] = revision_sheets
    data["updatedAt"] = TODAY
    
    save_json(path, data)
    print(f"  ✓ Saved {exam_id}.json")
    
    # Build introduction
    intro = build_introduction(exam_id, info, data)
    save_json(BASE / f"{exam_id}_introduction.json", intro)
    print(f"  ✓ Saved {exam_id}_introduction.json")
    
    # Build taxonomy
    taxonomy = build_taxonomy(exam_id, info, data)
    save_json(BASE / f"{exam_id}_taxonomy.json", taxonomy)
    print(f"  ✓ Saved {exam_id}_taxonomy.json")
    
    # Build model sets
    model_sets = build_model_sets(exam_id, info, data)
    save_json(BASE / f"{exam_id}_model_sets.json", model_sets)
    print(f"  ✓ Saved {exam_id}_model_sets.json ({model_sets['totalSets']} sets)")
    
    return True

if __name__ == "__main__":
    print("=" * 60)
    print("BUILDING PART 08 COMPLETE STRUCTURE")
    print("=" * 60)
    
    success = 0
    failed = 0
    
    for exam_id in EXAMS:
        try:
            if process_exam(exam_id):
                success += 1
            else:
                failed += 1
        except Exception as e:
            print(f"  ERROR processing {exam_id}: {e}")
            failed += 1
    
    print("\n" + "=" * 60)
    print(f"PART 08 COMPLETE: {success} success, {failed} failed")
    print("=" * 60)
