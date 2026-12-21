# Data Ownership — Kaunsi Data Kahan Rehti Hai

Created: 2026-12-21 (Split Roadmap Phase 6)
Rule: ek nazar me pata chale ki har data kahan hai, taaki koi galti se
user data R2 me ya content Firestore me na daale.

## Content Database → Cloudflare R2 (`abhyasos-content` bucket)

| Data | R2 key | Source (repo) |
|---|---|---|
| Chapter notes (1065 files) | `notes_data/<class>/<subject>/chNN.json` | `android/app/src/main/assets/notes_data/` |
| Practice banks / PYQs | `notes_data/practice_bank/*.json` | same |
| Model papers | `notes_data/model_papers/*.json` | same |
| NEET/JEE banks | `notes_data/neet_jee_bank/*.json` | same |
| NCERT PDFs / ebooks | `ebooks/…` | same (future upload) |
| OTA manifest / router | `ota_manifest.json`, `update_router.json` | repo root |

- Publish: `node scripts/publish-r2.mjs` (admin token required).
- Public read (student-safe). Admin PUT only.
- Yeh data **stateless** hai — kisi bhi time fresh upload se replace ho sakta hai,
  koi user isme locked nahi hai.

## User Database → Firebase Firestore (Google) — LOCKED, yahin rahega

Collections: `users/{uid}` + subcollections (`vault_state`, `test_history`,
`chapter_progress`, `bookmarks`, `focus_logs`, `feature_grants`),
`topper_showcase`, `district_roster`, `exam_rooms`, `app_config`,
`system_config`, `question_bank`, `question_overrides`, `crash_reports`,
`admin_audit`, `data_deletion_requests`, `uninstall_requests`,
`custom_roles`, `community_config`, `public_notes`.

- Auth: Firebase Auth + security rules (`firestore.rules`, default-deny).
- **D1 (Cloudflare SQLite) migration is explicitly out of scope.**
  Reason: Firebase Auth, rules, leaderboard, vault — sab Firestore ke saath
  bandhe hain; rewrite = weeks ka kaam, zero user benefit is scale pe.
- User data R2 pe **kabhi nahi** jayegi.

## On-device only (kisi cloud pe nahi)

- Local vault (AES-GCM/Keystore), downloaded notes cache (IDB/CacheStorage),
  OCR/AI models (`filesDir/ai_models/`, `tessdata/`), crash logs (optional upload).

## Decision log

- 2026-12-21: Content → R2, User → Firestore (hybrid). Splits execute hone
  ke baad bhi yehi boundary rahegi (dekho `SPLIT-ROADMAP.md` Phase 6).
