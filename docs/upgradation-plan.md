# AbhyasOS Admin Upgradation Plan — Web/PHP + Android

**Progress tracking:** Har phase aur sub-phase ke aage checkbox hai. Kaam poora hone par uska checkbox `[x]` mark karein; phase tab mark karein jab uske sabhi sub-phases complete hon.

- [x] **Phase 0 — Shared Foundation & Cross-Platform Contract** ([working draft](admin-phase0-contract.md))
  - [x] **0.1 Admin inventory:** PHP Admin routes/actions aur Android Admin screens/actions list karein; har feature ka data source, permission, current behavior, and missing gap record karein.
  - [x] **0.2 Canonical data ownership:** Content, media, notices, users/roles, questions, app settings, page layouts, and theme settings ke authoritative stores define karein; existing data ko preserve karne ka migration plan banayein.
  - [x] **0.3 Shared Admin API:** Versioned `/api/v1/admin/` contracts define karein. Dono panels same domain operations, validation, and server-side permission checks use karein.
  - [x] **0.4 Shared authentication and permissions:** PHP session + CSRF and Android Firebase ID token verify karke same user, role, and capability decisions apply karein.
  - [x] **0.5 Shared schemas and audit:** Content, media, roles, workflow states, page layouts, and theme settings ke versioned JSON schemas define karein. Dono clients ke actions same audit event format mein record hon.
  - [x] **0.6 Same-release rule:** Har feature ka backend/API, PHP interface, Android interface, and acceptance checks ek release slice mein deliver karein. Android par same capability touch-friendly UI mein ho; feature behavior and permissions equivalent rahen.

- [ ] **Phase 1 — Admin UX & Mobile Parity**
  - [ ] **1.1 Responsive admin screens:** PHP Admin tables ko mobile cards/compact views dein; Android Admin screens mein readable lists, clear navigation, and phone-sized forms rakhein.
  - [ ] **1.2 Feedback and validation:** Save/publish/delete actions par consistent success/error/loading feedback, inline validation, retry, and confirmation states add karein.
  - [ ] **1.3 Persistent list state:** Search, filters, sorting, and pagination ko refresh/back navigation par preserve karein; Android mein list state and scroll position retain karein.
  - [ ] **1.4 Touch and keyboard controls:** Minimum 44px touch targets, accessible focus states, keyboard shortcuts on web, and accessible move/reorder controls support karein.
  - [ ] **1.5 Dashboard usability:** Admin dashboard cards and quick actions ko role ke hisaab se customize/reorder karein; important counts and pending work ko dono panels par consistent rakhein.

- [ ] **Phase 2 — Content & Media Workflow**
  - [ ] **2.1 Rich content editor:** Chapters/notes ke liye bilingual editor, formatting toolbar, formula/table/image support, split preview, and safe HTML sanitization dein. Android par touch editor and preview dein.
  - [ ] **2.2 Content statuses:** Chapters, notes, and notices mein draft, in-review, approved, published, scheduled, archived, and trash states with clear transitions support karein.
  - [ ] **2.3 Media library:** Grid/list view, thumbnails, multi-file upload, progress, folder filters, instant search, metadata, and copy URL add karein. Android par camera/file picker and upload progress support karein.
  - [ ] **2.4 Bulk actions:** Chapters, MCQs, media, notices, and users par permission-checked bulk status, tag/class assignment, and delete/restore operations dein.
  - [ ] **2.5 Revisions and recovery:** Autosave drafts, content snapshots, revision compare/restore, soft delete, and clear conflict handling add karein.

- [ ] **Phase 3 — RBAC, Security & Audit Hardening**
  - [ ] **3.1 Capability audit:** Existing role/capability implementation ko route, API, and UI level par verify karein; gaps ke liye shared `can(...)` rules enforce karein.
  - [ ] **3.2 Request protection:** PHP forms/API ke liye CSRF; Android/API requests ke liye verified ID tokens; all mutations ke liye server-side authorization and input validation enforce karein.
  - [ ] **3.3 Upload and output safety:** File MIME/size checks, safe filenames, URL validation, output escaping, HTML sanitization, and abuse limits standardize karein.
  - [ ] **3.4 Audit trail:** Role changes, content edits, publishes, media deletes, settings, moderation, and restore actions ke actor/action/target/time/request ID and safe before/after summary log karein.
  - [ ] **3.5 Admin isolation:** Non-admin users ko admin routes/actions se server-side deny karein; client-side hidden buttons ko security control na maanein.

- [ ] **Phase 4 — API, Search & Performance**
  - [ ] **4.1 Versioned APIs:** Notes, MCQs, notices, media, users/roles, reports, builder, and theme ke stable `/api/v1/` contracts define karein with auth scopes, pagination, filtering, and consistent errors.
  - [ ] **4.2 Command palette:** Web par `Ctrl+K` and Android par search action se chapters, users, settings, notices, and admin tasks par quick jump dein.
  - [ ] **4.3 Backup and export:** Database, notes/content, media metadata, layouts, and theme config ka scheduled/one-click backup, export, integrity check, and restore workflow add karein.
  - [ ] **4.4 Caching and list performance:** Repeated dataset scans cache karein; large tables API-side pagination/filtering use karein; dashboard and search ke performance targets set karein.

- [ ] **Phase 5 — Visual Page Builder**
  - [ ] **5.1 Builder foundation:** Web par canvas, widget panel, outline/layers, settings, undo/redo, autosave, and desktop/tablet/mobile preview banayein. Android par touch canvas, block settings sheets, reorder, undo/redo, and preview dein.
  - [ ] **5.2 First-party widgets:** Heading, rich text, image, button, card, icon list, notice/banner, subject/exam grid, FAQ, and call-to-action widgets provide karein.
  - [ ] **5.3 Safe shared layout schema:** Versioned JSON schema, widget allowlist, server-side validation, safe content sanitization, and migration rules define karein; arbitrary PHP/JavaScript execution support na ho.
  - [ ] **5.4 Draft, preview, publish:** Authenticated preview, draft/published state, revision history, restore, publish confirmation, and stale-edit conflict handling dono panels mein implement karein.
  - [ ] **5.5 Templates:** Approved reusable section/page templates ko save, duplicate, import/export, validate, and reuse karne dein.
  - [ ] **5.6 Consistent rendering:** Same schema ko web, PHP portal, and supported Android surfaces par render karein; unsupported widgets ke liye safe fallback dein.
  - [ ] **5.7 Builder quality:** Lazy-load media, set image dimensions, preserve semantic headings, keyboard/touch accessibility, reduced-motion preference, and contrast checks.

- [ ] **Phase 6 — Theme Editor & Design System**
  - [ ] **6.1 Global design tokens:** Brand/surface/text colors, font families and scale, spacing, radius, shadows, and content width ko named tokens ke roop mein manage karein.
  - [ ] **6.2 Live preview:** Web and Android Admin mein viewport-aware preview dein; unsaved theme edits published theme ko change na karein.
  - [ ] **6.3 Header, footer, and navigation:** Logo, header/footer layout, navigation links, sticky behavior, and approved call-to-action settings edit karne dein.
  - [ ] **6.4 Page overrides and presets:** Page-specific background/spacing/width overrides, approved light/dark/brand presets, inheritance, and reset-to-default support karein.
  - [ ] **6.5 Validation and rollback:** Contrast/required-field checks, theme revisions, publish flow, and previous published theme restore dono panels mein dein.
  - [ ] **6.6 Safe customization:** Optional custom CSS ko restricted, size-limited, sanitized, previewable, revisioned field tak limit karein; source/theme file editing expose na karein.
  - [ ] **6.7 Cross-platform application:** Same published tokens web app, PHP portal, Android app, and builder previews mein apply karein; config unavailable ho to bundled defaults use hon.

- [ ] **Phase 7 — Content Quality & Editorial Workflow**
  - [ ] **7.1 Automated content checks:** JSON/HTML schema, required fields, broken links, media URLs, duplicate IDs, empty translations, and unsupported markup validate karein.
  - [ ] **7.2 Review workflow:** Draft → in-review → approved → published flow, reviewer assignment, comments, change summary, and scheduled publish/unpublish support karein.
  - [x] **7.3 Bilingual completeness:** EN/HI/UR completion status, missing-field report, per-language preview, Urdu RTL preview, and font/render checks dein.
  - [x] **7.4 Question bank QA:** Answer key, explanation, difficulty, topic/syllabus mapping, duplicate question detection, and approve/reject review flow add karein.
  - [ ] **7.5 Safe imports and provenance:** CSV/JSON import/export ke liye dry-run, row errors, duplicate handling, rollback snapshot, source/citation, syllabus version, and last-verified date support karein.
  - [ ] **7.6 Better search:** Admin and learner search mein typo tolerance, useful filters, saved views, relevant snippets, and keyboard navigation improve karein.

- [ ] **Phase 8 — Accessibility & Learner Experience**
  - [x] **8.1 Accessibility:** WCAG 2.2 AA ke against keyboard use, focus visibility, screen-reader labels, contrast, dialogs, tables, and error announcements audit/fix karein.
  - [x] **8.2 Low-bandwidth and offline UX:** Slow-network states, retry/resume, compressed media, loading/error states, offline-friendly reading, and low-end Android performance improve karein.
  - [x] **8.3 Localization:** Admin strings ko shared translation catalog mein rakhein; Hindi/English support, relevant Urdu RTL, fallback, and missing-string reporting dein.
  - [x] **8.4 Learner onboarding and preferences:** Class/board/exam/language setup, continue-learning entry, theme/text-size preferences, and notification controls improve karein.
  - [x] **8.5 Feedback and notices:** Contextual content/question report flow, report status, moderation follow-up, opt-in reminders, quiet hours, deduplication, and deep links support karein.

- [ ] **Phase 9 — Privacy, Account Security & Data Governance**
  - [x] **9.1 Staff account protection:** MFA/passkeys option, login alerts, session/device list, revoke sessions, idle timeout, and re-authentication for high-impact actions add karein.
  - [x] **9.2 Access reviews:** Least-privilege presets, temporary access expiry, role-change audit, and periodic access review workflow support karein.
  - [x] **9.3 Privacy operations:** Data inventory, retention schedule, export/correction/deletion requests, consent/preferences, and sensitive-data access audit define karein.
  - [x] **9.4 Secrets and incident readiness:** Secret rotation, secure headers/cookie settings, incident checklist, credential revocation, and evidence-preserving audit retention document karein.

- [ ] **Phase 10 — Reliability, Performance & Operations**
  - [x] **10.1 Health checks:** App, database, content origin/R2, Firebase dependencies, storage, and scheduled jobs ka safe health/readiness status show karein.
  - [x] **10.2 Observability:** Request IDs, structured error logs, latency/error metrics, slow query reporting, and PII/secret redaction add karein.
  - [x] **10.3 Job visibility and alerts:** Backup, sync, content publish, feed refresh, and bundle jobs ke last status, retries, and actionable alerts show karein.
  - [x] **10.4 Backup/restore drills:** Encrypted backups, retention, integrity checks, scheduled restore rehearsal, recovery time, and restore outcomes record karein.
  - [ ] **10.5 Safe releases and resilience:** Staging smoke checks, migration preflight, deploy version, rollback, feature-flagged rollout, timeout/retry/backoff, and idempotent actions support karein.

- [ ] **Phase 11 — Testing, Integration & Extensibility**
  - [x] **11.1 Critical-flow coverage:** Login/permissions, content publish/restore, media upload, notices, moderation, backups, builder, and theme flows ke automated checks add karein.
  - [x] **11.2 Contract and compatibility tests:** PHP, Android, web, API, and content schemas ke contract tests with old-schema migration fixtures add karein.
  - [x] **11.3 Cross-platform QA:** PHP browser and Android device/emulator coverage for roles, same data, Hindi/Urdu RTL, dark/light themes, and API error/retry cases include karein.
  - [x] **11.4 API and integration governance:** OpenAPI docs, deprecation policy, idempotency, signed webhooks, retries, and replay protection define karein.
  - [x] **11.5 Extension boundaries and help:** Versioned widget/validator/module interfaces, reviewed allowlists, in-context help, release notes, and operator runbooks maintain karein.
