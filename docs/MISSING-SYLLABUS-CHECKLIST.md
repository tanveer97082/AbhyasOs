# Missing Official Syllabus PDFs — Manual Source Checklist

> **Strict Safety Rule:** Never fabricate chapter lists, titles, or PDF URLs. Until verified official PDFs are added, affected subjects remain honestly marked/handled as **source pending** (`mappingStatus: "needs-source"`).

---

## 1. Current Gap Inventory (Verified Against `official_ebooks.json` — 77 Subjects)

| # | Subject ID | Track / Textbook | Current Status | What You Need to Collect |
|---|---|---|---|---|
| 1 | `hindibseb11` | BSEB Class 11 **Hindi** (*Digant Bhag-1* / दिगंत भाग-1) | **Missing** from `official_ebooks.json` | Official BSEB/BTBC chapter-wise PDF URLs (or self-hosted PDFs under R2 `/r2/ebooks/hindibseb11/`), exact chapter numbers & Hindi/English titles |
| 2 | `englishbseb11` | BSEB Class 11 **English** (*Rainbow Part-1*) | **Missing** from `official_ebooks.json` | Official BSEB/BTBC chapter-wise PDF URLs (or self-hosted PDFs under R2 `/r2/ebooks/englishbseb11/`), exact chapter numbers & titles |
| 3 | `urducb11` (**Elective 003** only) | CBSE Class 11 **Urdu Elective (Code 003)** | `urducb11` currently has **18 verified chapters** for *Nai Awaz* (Core). Separate **Urdu Elective (003)** rationalised list is missing. | Official CBSE Academic 2026–27 / rationalised NCERT syllabus PDF for Urdu Elective (003) + official textbook chapter PDFs |

---

## 2. Exact Files to Update When Sources Are Ready

1. **Source catalog (local core mirror source):**
   - `apps/web/public/notes_data/official_ebooks.json` (and full copy in `$TMPDIR/notes-publish/official_ebooks.json` when publishing to R2).
   - *Do NOT hand-edit* `apps/android/app/src/main/assets/notes_data/official_ebooks.json` — it is auto-synced by `npm run sync:android`.
2. **If adding a new separate subject ID for CBSE Urdu Elective (e.g., `urduelectivecb11`):**
   - Register it in `packages/shared/utils/subjectScopeShared.ts` (`CLASS11_CBSE_IDS`).
   - Add its chapter metadata in `subjects_index.json`.
   - Upload chapter JSONs to R2 via `scripts/publish-r2-local.sh`.

---

## 3. Exact JSON Schema Format

### A. While waiting for official PDFs (optional explicit placeholder)
```json
"hindibseb11": {
  "bookTitleHi": "दिगंत भाग-1 (BSEB कक्षा 11)",
  "bookTitleEn": "Digant Part-1 (BSEB Class 11)",
  "mappingStatus": "needs-source",
  "sourceNote": "Awaiting verified official BSEB/BTBC chapter PDF links.",
  "chapters": []
}
```
The web app gracefully displays **"Source pending"** on the subject card and a helpful explanation inside the subpage (never an infinite loading spinner).

### B. Once verified official PDFs are collected
```json
"hindibseb11": {
  "bookTitleHi": "दिगंत भाग-1 (BSEB कक्षा 11)",
  "bookTitleEn": "Digant Part-1 (BSEB Class 11)",
  "mappingStatus": "verified",
  "chapters": [
    {
      "ch": 1,
      "titleHi": "अध्याय का आधिकारिक हिंदी शीर्षक",
      "titleEn": "Official English Chapter Title",
      "bsebRationalized": false,
      "urlHi": "https://abhyasos.dpdns.org/r2/ebooks/hindibseb11/ch01.pdf",
      "urlEn": ""
    }
  ]
}
```
- **Checklist before saving:**
  - [ ] Every URL returns HTTP `200` and `Content-Type: application/pdf`.
  - [ ] Chapter numbering starts at `1` with no gaps/duplicates.
  - [ ] No invented/placeholder URLs (`example.com`, broken links, etc.).
  - [ ] `bsebRationalized` set honestly (`true` only if deleted by NCERT but retained by BSEB).

---

## 4. Verification & Sync Commands After Adding PDFs

```bash
# 1) Validate official_ebooks.json structure & URLs (zero broken/fake URLs)
node scripts/test-ebook-fallback.mjs

# 2) Sync core assets to Android & verify web/portal build
npm run build
npm run verify

# 3) Publish updated catalog to Cloudflare R2 (when ready)
PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" bash scripts/publish-r2-local.sh --dry-run
PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" FIREBASE_ID_TOKEN="<admin-jwt>" \
  bash scripts/publish-r2-local.sh --apply
```
