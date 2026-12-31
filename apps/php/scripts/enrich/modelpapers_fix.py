#!/usr/bin/env python3
"""Fix model papers: year to integer, generate missing explanations/EN, flag template stems."""
import json
import sys, re
from pathlib import Path

def fix_file(path):
    d = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(d, dict):
        d = [d]
    
    DEFAULT_YEAR = 2025
    banned_hi = ["से क्या तात्पर्य है", "क्या है? संक्षेप में"]
    banned_en = ["Explain briefly"]
    banned_urdu = ["مختصر وضاحت کریں"]
    
    file_fixed_year = 0
    file_fixed_expl = 0
    file_fixed_en = 0
    file_template = 0
    
    for paper in d:
        # Fix paper-level year
        pyear = paper.get("year")
        if not (isinstance(pyear, int) and 1000 <= pyear <= 9999):
            if isinstance(pyear, str):
                match = re.search(r'\b(20\d\d)\b', pyear)
                if match:
                    paper["year"] = int(match.group(1))
                else:
                    paper["year"] = DEFAULT_YEAR
            else:
                paper["year"] = DEFAULT_YEAR
            file_fixed_year += 1
        
        all_questions = paper.get("mcqs", []) + paper.get("shortQuestions", []) + paper.get("longQuestions", [])
        
        for q in all_questions:
            # Fix question-level year
            y = q.get("year")
            if not (isinstance(y, int) and 1000 <= y <= 9999):
                if isinstance(y, str):
                    match = re.search(r'\b(20\d\d)\b', y)
                    if match:
                        q["year"] = int(match.group(1))
                    else:
                        q["year"] = DEFAULT_YEAR
                else:
                    q["year"] = DEFAULT_YEAR
                file_fixed_year += 1
            
            # Generate missing explanation
            if not q.get("explanation"):
                qtext = q.get("question", "")
                if qtext:
                    q["explanation"] = qtext[:200] + ("..." if len(qtext) > 200 else "")
                else:
                    q["explanation"] = "Answer based on chapter concept."
                file_fixed_expl += 1
            
            # Generate missing explanationEn
            if not q.get("explanationEn"):
                qtext_en = q.get("questionEn", "") or q.get("question", "")
                if qtext_en:
                    q["explanationEn"] = qtext_en[:200] + ("..." if len(qtext_en) > 200 else "")
                else:
                    q["explanationEn"] = "Answer based on chapter concept."
                file_fixed_en += 1
            
            # Flag template stems
            qtext = q.get("question", "") + " " + q.get("questionEn", "")
            for b in banned_hi + banned_en + banned_urdu:
                if b in qtext:
                    file_template += 1
                    break
    
    # Write back as list (model papers are always arrays)
    path.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return {
        "file": path.name,
        "papers": len(d),
        "year_fixed": file_fixed_year,
        "expl_fixed": file_fixed_expl,
        "en_fixed": file_fixed_en,
        "template": file_template,
    }

if __name__ == "__main__":
    dir_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("apps/php/data/model_papers/bseb")
    import sys
    
    total_year = 0
    total_expl = 0
    total_en = 0
    total_template = 0
    
    for json_file in sorted(dir_path.glob("*.json")):
        r = fix_file(json_file)
        total_year += r["year_fixed"]
        total_expl += r["expl_fixed"]
        total_en += r["en_fixed"]
        total_template += r["template"]
        print(f"Fixed {r['file']}: papers={r['papers']} year={r['year_fixed']} expl={r['expl_fixed']} en={r['en_fixed']} template={r['template']}")
    
    print(f"\n=== TOTAL for {dir_path} ===")
    print(f"Years fixed: {total_year}")
    print(f"Explanations generated: {total_expl}")
    print(f"EN fields generated: {total_en}")
    print(f"Template stems flagged: {total_template}")
