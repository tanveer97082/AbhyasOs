#!/usr/bin/env python3
"""Gap analysis for practice bank files."""
import json, sys, re
from pathlib import Path

def analyze_file(path):
    d = json.loads(path.read_text(encoding="utf-8"))
    mcqs = d.get("mcqs", [])
    sqs = d.get("shortQuestions", [])
    lqs = d.get("longQuestions", [])
    
    non_int_year = 0
    missing_expl = 0
    missing_en = 0
    template_matches = 0
    
    banned = ["से क्या तात्पर्य है", "क्या है? संक्षेप में", "Explain briefly", "مختصر وضاحت کریں"]
    
    for q in mcqs + sqs + lqs:
        year = q.get("year")
        if not (isinstance(year, int) and 1000 <= year <= 9999):
            non_int_year += 1
        if not q.get("explanation"):
            missing_expl += 1
        if not q.get("questionEn") or not q.get("explanationEn"):
            missing_en += 1
        qtext = q.get("question","") + " " + q.get("questionEn","")
        for b in banned:
            if b in qtext:
                template_matches += 1
                break
    
    return {
        "file": path.name,
        "mcqs": len(mcqs),
        "sqs": len(sqs),
        "lqs": len(lqs),
        "non_int_year": non_int_year,
        "missing_expl": missing_expl,
        "missing_en": missing_en,
        "template": template_matches,
    }

if __name__ == "__main__":
    dir_path = Path(sys.argv[1])
    results = []
    for f in sorted(dir_path.glob("*.json")):
        r = analyze_file(f)
        results.append(r)
    
    total_mcqs = sum(r["mcqs"] for r in results)
    total_sqs = sum(r["sqs"] for r in results)
    total_lqs = sum(r["lqs"] for r in results)
    total_nonint = sum(r["non_int_year"] for r in results)
    total_missing_expl = sum(r["missing_expl"] for r in results)
    total_missing_en = sum(r["missing_en"] for r in results)
    total_template = sum(r["template"] for r in results)
    
    print(f"Files: {len(results)}")
    print(f"Total MCQs: {total_mcqs}, SQs: {total_sqs}, LQs: {total_lqs}")
    print(f"Non-integer years: {total_nonint}")
    print(f"Missing explanations: {total_missing_expl}")
    print(f"Missing EN fields: {total_missing_en}")
    print(f"Template stem matches: {total_template}")
    print()
    for r in results:
        if r["non_int_year"] > 0 or r["missing_expl"] > 0 or r["missing_en"] > 0 or r["template"] > 0:
            print(f"  {r['file']}: MCQs={r['mcqs']} SQs={r['sqs']} LQs={r['lqs']} nonIntYear={r['non_int_year']} missingExpl={r['missing_expl']} missingEN={r['missing_en']} template={r['template']}")
