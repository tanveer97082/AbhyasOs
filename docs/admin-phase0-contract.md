# Admin Phase 0 — Verified Inventory & Open Contract Decisions

**Status: INCOMPLETE.** Repository evidence is mapped below. No shared admin API, identity bridge, unified role policy, or unified audit pipeline has been implemented. Phase 0 remains unchecked until the open ownership and API decisions are resolved.

## 1. Verified Current State

| Domain | PHP/Web Admin | Android Admin | Evidence / consequence |
| :--- | :--- | :--- | :--- |
| PHP auth | PHP session cookie; PHP-issued HS256 JWT accepted by `AuthMiddleware` | Not used by native admin | `apps/php/src/Support/SessionService.php`, `TokenService.php`, `AuthMiddleware.php` |
| Firebase auth | Not accepted by PHP `TokenService` | Firebase ID token sent to Firestore REST; `requireAdminToken` checks verified email and live Firestore role/allowlist | `apps/android/.../AdminPanelFirestoreHelpers.kt`; `TokenService` issuer is `abhyasos-php` |
| R2 auth | PHP CMS writes local files; no call to Worker from its chapter save route | Worker accepts Firebase ID token for R2 publish | `services/content-api/src/index.ts` verifies RS256 token, `email_verified`, allowlist/Firestore `role == admin`; route only publishes content |
| Admin API routes | `/api/admin/*` routes in PHP front controller | Direct Firestore REST operations from `AdminPanelManager` and owner panel | No `/api/v1/admin/*` route currently exists |
| Authorization | SQL `role_permissions`; 8 capability keys in `RoleMiddleware` | Android local/live role checks plus Firestore Rules | Firestore `isAdmin()` is allowlist or user doc `role == 'admin'`; it does not evaluate SQL capability arrays |
| Accounts | SQL `users.id` is numeric; schema has no Firebase UID field | Firestore `users/{uid}` keyed by Firebase UID | No explicit account-link table/field found; same email is not proof of same account |
| Content | `NotesRepository` reads/writes JSON under `NOTES_DATA_DIR`; CMS save writes that working copy | Android admin edits Firestore question bank/overrides | Published content is R2 (`README.md`, `docs/MASTER-PLAN.md`); PHP save route does not itself publish to R2 |
| Media/ebooks | Upload bytes to PHP `public/uploads`; ebook metadata in `official_ebooks.json` | No matching full media/ebook admin workflow found in the Android manager | PHP file storage and Firestore app data are separate domains |
| Feeds/notices | Official feed JSON through PHP admin routes | Broadcast notice and live test in Firestore `community_config` | Official notice feed and broadcast are separate resources |
| Teams/tests | SQL teams/team members | Firestore `exam_rooms` and `community_config`; live test controls | Separate stores and models |
| Reports | SQL `content_reports` and moderation routes | Firestore crash/question/deletion/uninstall request collections | Separate queues; no common report ID contract |
| Settings | SQL `site_settings` | Firestore `app_config/*`, `system_config/*` | Site settings and app configuration have separate scopes |
| Audit | SQL `admin_audit_logs` via `AuditLogger` | Firestore `admin_audit` from Android helpers | Separate stores/event formats; Android events are not in SQL log |

### Existing PHP admin route groups

The front controller exposes `/api/admin/overview`; user list/create/role/ban/reset; chapter list/update and full-notes/taxonomy/MCQ tagging; media list/upload/ebooks; feed update; teams save/delete; reports/resolve; audit logs; roles; settings; health; backup export/import. Each controller applies role/capability checks. Global PHP API middleware applies CORS and a global rate limit; cookie-authenticated mutations use CSRF checks through `AuthMiddleware`/`SessionService`.

### Existing Android admin actions

`AdminPanelManager` reads dashboard, users, crash reports, live/broadcast state, question collections, roles, app config, audit, and data requests. It writes user roles/feature grants, crash status, live tests, broadcast notice, question overrides, app config, uninstall state, and deletion outcomes. The owner settings panel also calls `FirebaseCommunityStore` to publish/close tests and notices.

## 2. Decisions Supported by Repository Evidence

1. **Published study content:** R2 plus `bundles/index.json` is the published source of truth. PHP `NOTES_DATA_DIR` is a working/runtime copy. A successful PHP local save is not proof that R2 or clients have the new published version.
2. **No implicit account merge:** SQL accounts and Firebase accounts remain distinct until an explicit, verified link exists. Never join by email alone; PHP users currently have no Firebase UID field.
3. **Separate resource domains:** Official feed JSON is distinct from Firestore broadcast notices; SQL teams are distinct from Firestore exam rooms/live events; SQL site settings are distinct from Firebase app config.
4. **Current role policy is split:** SQL capability arrays and Firestore `role`/`custom_roles` must not be described as one implemented policy. Firestore Rules currently checks admin role/allowlist, not the PHP capability list.
5. **Current audit is split:** SQL `admin_audit_logs` and Firestore `admin_audit` are both active stores. A unified audit destination has not been selected or implemented.

## 3. API and Auth Contract: What Is Known, What Is Not

### Verified facts

- PHP Admin uses `/api/admin/*`, PHP sessions, and PHP-issued JWTs. Those JWTs are not Firebase ID tokens.
- The Cloudflare Worker verifies Firebase ID tokens for the R2 publish operation. It has no PHP SQL connection and currently exposes content read/publish and WhatsApp OTP routes, not a general admin API.
- Android Admin calls Firestore REST directly using Firebase ID tokens. Firestore Rules are the server-side enforcement for those direct requests.
- Therefore the earlier proposed single PHP `/api/v1/admin/` gateway is **not yet a validated decision**: it needs a Firebase token verifier plus a defined, secure way to access Firestore-owned resources and map Firebase UID to PHP SQL user. The Worker is also not currently a replacement for PHP SQL admin routes.

### Contract baseline (not endpoint implementation)

Any future shared admin contract must:

- Return the same operation result and capability decision to both clients for a shared resource.
- Authenticate PHP sessions with CSRF on cookie mutations and authenticate Android using a server-verified Firebase ID token.
- Resolve actor identity and capabilities on the server; never trust client-supplied role, capability, or audit actor fields.
- Use stable resource IDs, explicit schema/revision values for editable content, server-side pagination, and consistent permission/validation/conflict errors.
- Generate audit events server-side for privileged changes and redact tokens, passwords, and sensitive learner data.
- Keep the existing R2 publish Worker as the current R2 writer until an alternative is implemented and verified.

### Resource ownership that the API contract must preserve

- PHP SQL: portal users, teams, reports, site settings, and SQL role permissions.
- R2/content pipeline: published notes, bundles, and R2-backed content objects.
- Firestore: Firebase UID profiles, app/community config, live exam rooms/events, question overrides, and Firebase-native reports/requests.
- PHP file origin: current uploaded media bytes and PHP-managed ebook/feed JSON working files.

## 4. Exact Phase 0 Exit Criteria

Phase 0 can be marked complete only after all are true:

- [x] PHP routes and Android admin read/write actions are inventoried against source files.
- [ ] A canonical owner is decided for every shared resource, including who owns roles/capabilities and the cross-system user identity link.
- [ ] API hosting and Firestore access design are decided: PHP gateway with verified Firebase auth/access, Worker/gateway composition, or separate domain APIs with a shared contract.
- [ ] Auth and authorization behavior is specified end-to-end for PHP session users, Firebase users, staff capabilities, and Firestore Rules.
- [ ] Versioning/revision and audit event contracts are finalized for SQL, R2/content, and Firestore operations.
- [x] User requirement is fixed: matching features must ship in PHP Admin and Android Admin in the same release slice, with platform-appropriate UI.

These open items are architectural decisions, not missing documentation formatting. The implementation plan should not assume a single `/api/v1/admin/` host until they are resolved.

## 5. Source Map

- PHP routes and page guard: `apps/php/public/index.php`.
- PHP user schema, role capabilities, and audit schema: `apps/php/database/schema.sql`, `apps/php/src/Middleware/RoleMiddleware.php`, `apps/php/src/Support/AuditLogger.php`.
- PHP API auth and CSRF: `apps/php/src/Middleware/AuthMiddleware.php`, `apps/php/src/Support/SessionService.php`, `apps/php/src/Support/TokenService.php`.
- PHP CMS file and content operations: `apps/php/src/Controllers/CmsController.php`, `apps/php/src/Support/NotesRepository.php`.
- Android Firebase admin operations: `apps/android/app/src/main/java/com.abhyasos.prep/AdminPanelManager.kt`, `AdminPanelFirestoreHelpers.kt`, and `settings/SettingsOwnerPanelSection.kt`.
- Firebase authorization rules: `services/firebase/firestore.rules`.
- Existing Firebase ID token verification and R2 publish: `services/content-api/src/index.ts`.
- Published R2 ownership: `README.md`, `docs/MASTER-PLAN.md`, `bundles/index.json`, and `services/content-api/`.
