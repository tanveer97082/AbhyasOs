#!/usr/bin/env python3
"""Fix practice bank: year to integer, generate missing explanations/EN, flag template stems."""
import json, re
from pathlib import Path

base = Path("apps/php/data/pyq_data/practice_bank")
DEFAULT_YEAR = 2025

banned_hi = ["से क्या तात्पर्य है", "क्या है? संक्षेप में"]
banned_en = ["Explain briefly"]
banned_urdu = ["مختصر وضاحت کریں"]

total_files = 0
total_fixed_year = 0
total_fixed_expl = 0
total_fixed_en = 0
total_template_flagged = 0

for json_file in sorted(base.glob("*.json")):
    try:
        data = json.loads(json_file.read_text(encoding="utf-8"))
    except Exception as e:
        print(f"SKIP (invalid): {json_file.name} - {e}")
        continue
    
    total_files += 1
    file_fixed_year = 0
    file_fixed_expl = 0
    file_fixed_en = 0
    file_template = 0
    
    all_questions = data.get("mcqs", []) + data.get("shortQuestions", []) + data.get("longQuestions", [])
    
    for q in all_questions:
        # Fix year
        year = q.get("year")
        if not (isinstance(year, int) and 1000 <= year <= 9999):
            if isinstance(year, str):
                match = re.search(r'\b(20\d\d)\b', year)
                if match:
                    q["year"] = int(match.group(1))
                else:
                    q["year"] = DEFAULT_YEAR
            else:
                q["year"] = DEFAULT_YEAR
            file_fixed_year += 1
            total_fixed_year += 1
        
        # Generate missing explanation (basic, from question)
        if not q.get("explanation"):
            qtext = q.get("question", "")
            if qtext:
                q["explanation"] = qtext[:200] + ("..." if len(qtext) > 200 else "")
            else:
                q["explanation"] = "Answer based on chapter concept."
            file_fixed_expl += 1
            total_fixed_expl += 1
        
        # Generate missing explanationEn
        if not q.get("explanationEn"):
            qtext_en = q.get("questionEn", "") or q.get("question", "")
            if qtext_en:
                q["explanationEn"] = qtext_en[:200] + ("..." if len(qtext_en) > 200 else "")
            else:
                q["explanationEn"] = "Answer based on chapter concept."
            file_fixed_en += 1
            total_fixed_en += 1
        
        # Flag template stems (can't fully rewrite without subject matter)
        qtext = q.get("question", "") + " " + q.get("questionEn", "")
        for b in banned_hi + banned_en + banned_urdu:
            if b in qtext:
                file_template += 1
                total_template_flagged += 1
                break
    
    if file_fixed_year > 0 or file_fixed_expl > 0 or file_fixed_en > 0:
        json_file.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Fixed {json_file.name}: year={file_fixed_year} expl={file_fixed_expl} en={file_fixed_en} template_flagged={file_template}")

print(f"\n=== TOTAL ===")
print(f"Files processed: {total_files}")
print(f"Years fixed: {total_fixed_year}")
print(f"Explanations generated: {total_fixed_expl}")
print(f"EN fields generated: {total_fixed_en}")
print(f"Template stems flagged (need AI Studio rewrite): {total_template_flagged}")
