# Admin Phase 0 — Shared Foundation & Cross-Platform Contract

**Status: COMPLETE (code-based).** Phase 0 decisions are implemented in code, not just documented:
the canonical ownership registry, the shared `/api/v1/admin/*` API, the dual-credential
auth resolver with verified account linking, the versioned schema registry, and the unified
audit envelope all exist and are covered by smoke/unit verification (see §6).
Repository evidence that led to these decisions is preserved in
[`admin-phase0-ownership-validation.md`](admin-phase0-ownership-validation.md).

## 1. Decisions (locked)

1. **No storage migration.** Every existing store stays in place. Phase-0 state is additive
   only: `users.firebase_uid` (nullable, observational), `account_links` table,
   `admin_audit_logs.actor_type` / `source` columns (defaulted). Existing rows are never
   rewritten; `Database::ensureSchema()` applies the additions idempotently on boot.
2. **Published content:** R2 + `bundles/index.json` is the published source of truth, written
   only by the Cloudflare Worker. PHP `NOTES_DATA_DIR` is the working copy; a PHP local save
   is not proof of publication.
3. **No implicit account merge.** Identities are typed — `php_user:<id>` / `firebase_uid:<uid>` —
   and are **never** inferred from a matching email. A Firebase actor gains PHP capabilities
   only through an explicit verified `account_links` row, created by
   `POST /api/v1/admin/account-links` when a PHP credential **and** a verified Firebase ID
   token are presented in the same request. (`users.firebase_uid`, recorded at Firebase login,
   is observability only and confers nothing.)
4. **Separate resource domains stay separate:** official feed JSON ≠ Firestore broadcast notices;
   SQL teams ≠ Firestore exam rooms; SQL `site_settings` ≠ Firestore `app_config/*`;
   Firestore `question_overrides` is an Android overlay, never the canonical question bank.
5. **One capability decision:** `RoleMiddleware::can(user, action)` (SQL `role_permissions` +
   `ACTION_RULES`) is the single server-side policy for the shared API and PHP panel.
   Firestore Rules `isAdmin()` continues to gate Firestore-native Android writes only.
6. **Audit: two stores, one envelope.** SQL `admin_audit_logs` (PHP + shared API) and Firestore
   `admin_audit` (Android-native) remain, but every event now uses envelope v1
   (`schemaVersion`, `source`, typed `actorType`/`actorId`, `requestId`, redacted details) —
   PHP via `AuditLogger::recordShared()`, Android via `writeAdminAuditEntry()`.
7. **Versioning/revision:** domain schemas are versioned and exposed via
   `GET /api/v1/admin/schemas/{name}` (delegating to the existing validators — BuilderSchema,
   ThemeTokens, ContentStatus — never redefined). Editable resources carry
   `revision = sha256(content)` (`AdminContract::revisionFor`) for stale-edit detection.

## 2. Canonical ownership (0.2)

Machine-readable registry: `AdminContract::ownership()` → `GET /api/v1/admin/ownership`.
Summary: published content → R2/Worker; working copy, media bytes, official notices, questions,
builder layout, theme tokens → PHP (files / SQL `site_settings`); PHP accounts/teams/reports/
settings/roles → SQL; Firebase accounts/app-config/broadcast/exam-rooms → Firestore;
account links → SQL `account_links`; capabilities → SQL `role_permissions` via `can()`;
audit → both stores, one envelope.

## 3. Shared Admin API (0.3)

Base: `/api/v1/admin/*` (implemented in `AdminApiController`, PHP gateway). Legacy `/api/admin/*`
and `/api/v1/*` routes are unchanged. All `/api/v1/admin/*` responses use the envelope
`{ ok, schemaVersion: 1, data…, revision? }`; errors `{ ok:false, error, details? }`
(401/403/404/409/422). Endpoints:

| Endpoint | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/admin/contract` | public | Discovery: endpoints, auth modes, envelopes, same-release rule |
| `GET /api/v1/admin/ownership` | public | Ownership registry + migration rules |
| `GET /api/v1/admin/schemas` · `/schemas/{name}` | any authenticated actor | Versioned schema registry |
| `GET /api/v1/admin/me` | PHP session/JWT **or** verified Firebase ID token | Resolved typed actor: role, capabilities, can-map |
| `GET /api/v1/admin/audit` | `can(audit.logs)` | Unified audit envelope, `?action&source&page&limit` |
| `GET /api/v1/admin/account-links` | PHP session/JWT | Caller's verified links |
| `POST /api/v1/admin/account-links` `{idToken}` | PHP credential + verified Firebase token | Create verified link (409 on conflicting counterpart) |

## 4. Shared authentication & permissions (0.4)

`SharedAuth::resolveActor()` produces ONE actor shape from either credential:

- **PHP:** session cookie (CSRF on mutations) or PHP HS256 JWT → `php_user:<id>`, role from SQL
  (grant expiry honoured via `effectiveRole()`).
- **Firebase:** ID token verified RS256 against Google certs (1 h disk cache), checking
  signature, `iss`/`aud` = Firebase project (`FIREBASE_PROJECT_ID` env → `firebase-applet-config.json`
  `projectId`), `exp`, `sub`, `email_verified` → `firebase_uid:<uid>`. If a verified
  `account_links` row exists, the actor carries that PHP user's role/capabilities (marked
  `via: firebase-linked`); otherwise it is authenticated but a capability-less `student`.

All capability checks go through `RoleMiddleware::can()`; client-supplied role/capability/actor
fields are ignored. Cookie mutations keep CSRF (`AuthMiddleware`/`SessionService`); bearer
mutations need no CSRF (not ambient credentials).

## 5. Shared schemas & audit (0.5)

Registry (`AdminContract::schemaProviders()`): `builder_layout`, `theme_tokens`,
`content_workflow`, `roles` (capabilities + ACTION_RULES + live role table), `media`, `chapter`,
`notice`, `audit_event`, `account_link`, `actor`. Audit writers: `AuditLogger::recordShared()`
(PHP/shared, server-side redaction, `actor_type`/`source` columns) and Android
`writeAdminAuditEntry()` (Firestore fields `schemaVersion/source/actorType/actorId/requestId`
added). Read path: `AuditLogger::normalizeRow()` → `GET /api/v1/admin/audit`.

## 6. Exit criteria & verification

- [x] PHP routes and Android admin read/write actions inventoried (ownership-validation doc).
- [x] Canonical owner decided for every shared resource incl. roles/capabilities + identity link (§1–2, code registry).
- [x] API hosting decided: PHP `/api/v1/admin/*` gateway; Worker remains sole R2 writer; Firestore-native domains stay direct-to-Firestore under Rules (§3).
- [x] Auth/authz specified **and implemented** end-to-end for PHP + Firebase actors (§4).
- [x] Versioning/revision + audit contracts finalized and implemented (§5, `AdminContract`, `AuditLogger::recordShared`).
- [x] Same-release rule fixed and published as data (`AdminContract::sameReleaseRule()`, §3 contract endpoint): backend + PHP + Android + acceptance checks in one release slice; equivalent behavior/permissions, platform-appropriate UI.

Verification (2026-12-28): HTTP smoke against `php -S` + temp SQLite — 23/23 pass
(contract, ownership, schemas, `/me` PHP/Firebase-student decisions, audit gating, account-link
rejection paths). In-process unit checks — 13/13 pass (RS256 accept/reject-expired/
reject-unverified-email, linked vs unlinked actor mapping, `recordShared` envelope round-trip
with redaction). Existing `scripts/test-critical-flows.mjs`: 76 pass / 17 fail — **identical on
clean HEAD**, i.e. pre-existing failures unrelated to Phase 0.

## 7. Source map

- Registry/envelope/schemas: `apps/php/src/Support/AdminContract.php`
- Dual-credential auth: `apps/php/src/Support/SharedAuth.php`
- Audit envelope: `apps/php/src/Support/AuditLogger.php` (`recordShared`, `normalizeRow`)
- Endpoints: `apps/php/src/Controllers/V1/AdminApiController.php` (`admin/*` handlers)
- Schema/migration: `apps/php/database/schema.sqlite.sql`, `schema.sql`, `src/Config/Database.php` (`ensureSchema`)
- Firebase login UID record: `apps/php/src/Controllers/AuthController.php` (`firebaseLogin`, `verifyFirebaseToken`)
- Android audit envelope fields: `AdminPanelFirestoreHelpers.kt` (`writeAdminAuditEntry`)
- Evidence/audit of prior state: `docs/admin-phase0-ownership-validation.md`
