#!/usr/bin/env python3
"""Gap analysis for NEET question bank files."""
import json, sys, re
from pathlib import Path

def analyze_file(path):
    d = json.loads(path.read_text(encoding="utf-8"))
    mcqs = d.get("mcqs", [])
    missing_expl = 0
    non_int_year = 0
    template_matches = 0
    
    banned_hi = ["से क्या तात्पर्य है", "क्या है? संक्षेप में"]
    banned_en = ["Explain briefly"]
    banned_urdu = ["مختصر وضاحت کریں"]
    
    for m in mcqs:
        if not m.get("explanation") or not m.get("explanationEn"):
            missing_expl += 1
        year = m.get("year")
        if not (isinstance(year, int) and 1000 <= year <= 9999):
            non_int_year += 1
        q = m.get("question", "") + " " + m.get("questionEn", "")
        for b in banned_hi + banned_en + banned_urdu:
            if b in q:
                template_matches += 1
                break
    
    return {
        "file": path.name,
        "mcq_count": len(mcqs),
        "missing_explanations": missing_expl,
        "non_integer_years": non_int_year,
        "template_stem_matches": template_matches,
    }

if __name__ == "__main__":
    dir_path = Path(sys.argv[1])
    results = []
    for f in sorted(dir_path.glob("*.json")):
        r = analyze_file(f)
        results.append(r)
        print(f"{r['file']}: MCQs={r['mcq_count']} missingExpl={r['missing_explanations']} nonIntYear={r['non_integer_years']} template={r['template_stem_matches']}")
    
    total_mcqs = sum(r["mcq_count"] for r in results)
    total_missing = sum(r["missing_explanations"] for r in results)
    total_nonint = sum(r["non_integer_years"] for r in results)
    total_template = sum(r["template_stem_matches"] for r in results)
    print(f"\n=== SUMMARY for {dir_path} ===")
    print(f"Files: {len(results)}")
    print(f"Total MCQs: {total_mcqs}")
    print(f"Missing explanations: {total_missing}")
    print(f"Non-integer years: {total_nonint}")
    print(f"Template stem matches: {total_template}")
