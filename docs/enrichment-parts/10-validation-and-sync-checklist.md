# Part 10 — Validation, Sync, Countdown Registry & Integration Checklist

Run these steps **after saving Google AI Studio JSON outputs back into `apps/php/data/`**.

---

## 1. Critical Sync Safety Rules (Read First!)

> [!CAUTION]
> **Do NOT run `build_indices.py --apply` after editing `by_exam/{examId}.json` directly without syncing back into `competitive_exams.json`!**
> `apps/php/scripts/build_indices.py` reads `apps/php/data/exam_data/exams/competitive_exams.json` and **overwrites** every `by_exam/{examId}.json` and `exam_data/exams/index.json`!

- **Board chapters (`notes_data/boards/{bseb|cbse}/...`):** Safe to edit directly in place. Regenerate `revision_data/` extracts (Step 3) and refresh indices (Step 4).
- **Competitive exams (`exam_data/exams/by_exam/{examId}.json`):** Sync updated exam object back into `exam_data/exams/competitive_exams.json` **first**, *then* run `build_indices.py --apply`.
- **Official PDFs (`notes_data/ebooks/official_ebooks.json`):** Keep `mappingStatus: "needs-source"` with empty URLs for unverified entries (`hindibseb11`, `englishbseb11`, and CISCE ICSE/ISC links). Never fabricate URLs.

---

## 2. Exact Post-Paste Validation & Sync Commands

```bash
# 1. Validate v2 JSON layout, 25 canonical tags, path aliases, taxonomy & duplicate IDs
python3 apps/php/scripts/validate_data.py

# 2. Content quality, template-stem ratio & regression gate (baseline-guarded)
node scripts/audit-content-quality.mjs --dir apps/php/data/notes_data --fail-on-regression

# 3. Regenerate compact revision_data/ extract for enriched board chapter(s)
# (Uses build_revision_doc() from apps/php/scripts/migrate_v2.py directly — safe for single files!)
python3 - <<'PY'
import json
from pathlib import Path
import sys
sys.path.insert(0, "apps/php/scripts")
from migrate_v2 import build_revision_doc

data_root = Path("apps/php/data")
notes_dir = data_root / "notes_data" / "boards"
rev_dir = data_root / "revision_data" / "boards"
updated = 0
for p in sorted(notes_dir.rglob("ch*.json")):
    rel = p.relative_to(notes_dir)
    out = rev_dir / rel
    ch = json.loads(p.read_text(encoding="utf-8"))
    doc = build_revision_doc(ch, f"notes_data/boards/{rel.as_posix()}")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    updated += 1
print(f"Regenerated {updated} revision_data extracts.")
PY

# 4. Dry-run then apply index rebuild (_meta/tags_index.json, taxonomy cache, manifest, by_exam/)
#    ⚠️ Sync any direct by_exam/ edits into competitive_exams.json FIRST!
python3 apps/php/scripts/build_indices.py --dry-run
python3 apps/php/scripts/build_indices.py --apply

# 5. PHP syntax & data verification
php -l apps/php/public/index.php
php -l apps/php/src/Support/NotesRepository.php
php -l apps/php/src/Controllers/ExamsController.php
php -l apps/php/src/Controllers/PageController.php
php scripts/verify-php-data.php

# 6. JS portal build, contracts & cross-platform verification (repo uses pnpm by default)
pnpm run build && pnpm run verify
pnpm run test:contracts && pnpm run test:cross-platform

# 7. Android compilation check (from apps/android/)
cd apps/android && ./gradlew :app:compileDebugKotlin
```

---

## 3. Known Data Cleanup Checklist

- [ ] **`exam_track_packs.json`:** Deduplicate `id: "track-phy-board-class12"` (currently appears at lines 16 and 100 of `apps/php/data/exam_data/exams/exam_track_packs.json`).
- [ ] **`countdown_timers.json` vs `exams/index.json`:** Align `rms` classes (`countdown_timers.json` has `[6]`, `exam_data/exams/index.json` has `[6, 9]`).
- [ ] **`official_ebooks.json`:** Verify or retain `mappingStatus: "needs-source"` on `.subjects.hindibseb11` and `.subjects.englishbseb11` (plus all ICSE/ISC CISCE entries).
- [ ] **`year` coverage gaps:** Raise `practice_bank` (`79.9%` → `100%`), `chapter_notes.mcqs` & `competitive_bank` (`93.7%` → `100%`), `longQuestions` (`96.7%`), `shortQuestions` (`97.7%`).

---

## 4. Master Countdown Timers Registry (All 26 Active Timers)

Source: `apps/php/data/exam_data/calendar/countdown_timers.json` (`updatedAt: 2026-12-31`).

| # | `examId` | Exam Name | Exam Date | Classes | Tier |
|---|----------|-----------|-----------|---------|------|
| 1 | `sainik` | Sainik School Class 6 | 2027-01-15 | 6 | competitive |
| 2 | `sainik-class9` | Sainik School Class 9 | 2027-01-17 | 9 | competitive |
| 3 | `rms` | RMS Class 6 | 2027-02-10 | 6 (index: 6, 9) | competitive |
| 4 | `rms-class9` | RMS Class 9 | 2027-02-12 | 9 | competitive |
| 5 | `icse-class10` | ICSE Class 10 | 2027-02-15 | 10 | board |
| 6 | `simutala` | Simutala Class 6 | 2027-02-20 | 6 | competitive |
| 7 | `isc-class11` | ISC Class 11 | 2027-02-20 | 11 | board |
| 8 | `simutala-class9` | Simutala Class 9 | 2027-02-22 | 9 | competitive |
| 9 | `isc-class12` | ISC Class 12 | 2027-02-22 | 12 | board |
| 10 | `rimc` | RIMC Class 8 | 2027-03-05 | 8 | competitive |
| 11 | `madarsa-munshi` | Bihar Madarsa Munshi/Faukani | 2027-03-15 | 5, 6, 7, 8 | board |
| 12 | `emrs` | EMRS Class 6 | 2027-03-20 | 6 | competitive |
| 13 | `madarsa-maulvi` | Bihar Madarsa Maulvi | 2027-03-20 | 10 | board |
| 14 | `madarsa-alim` | Bihar Madarsa Alim | 2027-03-25 | 12 | board |
| 15 | `madarsa-kamil` | Bihar Madarsa Kamil | 2027-03-30 | 13, 14, 15 | board |
| 16 | `kvs` | KVS Admission Test | 2027-04-01 | 1, 6, 9 | foundation |
| 17 | `jnvst` | JNVST 2027 | 2027-04-15 | 6, 9 | foundation |
| 18 | `amu` | AMU Class 6 | 2027-05-10 | 6 | competitive |
| 19 | `amu-class9` | AMU Class 9 | 2027-05-12 | 9 | competitive |
| 20 | `amu-class11` | AMU Class 11 | 2027-05-14 | 11 | competitive |
| 21 | `jmi` | JMI Class 6 | 2027-05-20 | 6 | competitive |
| 22 | `jmi-class9` | JMI Class 9 | 2027-05-22 | 9 | competitive |
| 23 | `jmi-class11` | JMI Class 11 | 2027-05-24 | 11 | competitive |
| 24 | `islamic` | Islamic Studies Entrance | 2027-06-10 | 5, 8, 11 | foundation |
| 25 | `ntse` | NTSE 2027 | 2027-11-05 | 10 | competitive |
| 26 | `olympiad` | Olympiad 2027 | 2027-12-01 | 1–10 | foundation |

---

## 5. Implemented PHP & Android Integration Files

### PHP Web (`apps/php/`)
- Controller: [ExamsController.php](../../apps/php/src/Controllers/ExamsController.php) (`/api/exams`, `/api/exams/{id}`, `/api/exams/{id}/chapter`, `/api/countdowns`, `/api/revision*`, `/api/pyq/under10*`, `/api/meta/tags`)
- Repository: [NotesRepository.php](../../apps/php/src/Support/NotesRepository.php)
- Page Controller & Router: [PageController.php](../../apps/php/src/Controllers/PageController.php) + [index.php](../../apps/php/public/index.php) (`/exams`)
- View & Frontend JS: [exams.php](../../apps/php/views/exams.php) + [exams.js](../../apps/php/public/assets/js/exams.js)

### Android App (`apps/android/app/src/main/java/com.abhyasos.prep/`)
- Repository: [NotesRepository.kt](../../apps/android/app/src/main/java/com.abhyasos.prep/NotesRepository.kt)
- Exams Screen: [CompetitiveExamsActivity.kt](../../apps/android/app/src/main/java/com.abhyasos.prep/CompetitiveExamsActivity.kt)
- Nav Drawer: [MainActivityNavDrawer.kt](../../apps/android/app/src/main/java/com.abhyasos.prep/main/MainActivityNavDrawer.kt)
- WebView Security Allowlist: [MainActivityWebView.kt](../../apps/android/app/src/main/java/com.abhyasos.prep/main/MainActivityWebView.kt)
- Countdown Widget: [ExamCountdownWidgetProvider.kt](../../apps/android/app/src/main/java/com.abhyasos.prep/ExamCountdownWidgetProvider.kt)

*(Legacy compatibility aliases: 39 prefix + 44 file mappings remain active in `apps/php/data/_meta/path_aliases.json`.)*
