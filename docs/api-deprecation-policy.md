# API Deprecation Policy — AbhyasOS

**Owner:** AbhyasOS Platform Team  
**Status:** Draft (Phase 11.4 — API & integration governance)  
**Applies to:** PHP admin/learner API at `/api` (legacy) and `/api/v1` (versioned).

---

## 1. Versioning strategy

| Base path | Status | Intended for |
|-----------|--------|--------------|
| `/api/*` | Legacy, frozen | Existing learners/admin clients. No new breaking features; only security/bug fixes. |
| `/api/v1/*` | Stable, versioned | New and migrated integrations. Contract changes go through the deprecation lifecycle below. |

### Path mapping
- Legacy: `GET  /api/health`  → versioned: `GET  /api/v1/health`
- Legacy: `POST /api/auth/login` → versioned: `POST /api/v1/auth/login`
- Legacy: `GET  /api/admin/users` → versioned: `GET  /api/v1/admin/users`

New clients should target `/api/v1`. Legacy `/api` remains available for existing clients until sunset.

---

## 2. Deprecation lifecycle

A version/resource is considered deprecated when it is announced as such, **not** when it is removed.

```
stable → deprecated → sunset → removed
   ↑        ↓           ↓         ↓
 announce   Deprecation  Sunset    410 Gone
 header     header       header    (no body guarantee)
```

1. **Stable** — Fully supported. Breaking changes require a minor/major version bump (`/api/v1` → `/api/v2`).
2. **Deprecated** — Still works, but clients must migrate. Announced with:
   - `Deprecation: true` response header on deprecated endpoints.
   - Entry in this policy + release notes with a target sunset date.
3. **Sunset** — Endpoint stops working after the sunset date. Announced with:
   - `Sunset: <HTTP-date>` response header (RFC 8594), e.g. `Sunset: Sat, 31 Dec 2027 23:59:59 GMT`.
   - `Deprecation: true` header kept.
   - Clients receive `410 Gone` (or `429` during grace) after sunset.
4. **Removed** — Route returns `410 Gone` / `404`; documentation moved to archive.

### Minimum deprecation window
- At least **90 days** between `Deprecation: true` announcement and the `Sunset` date for minor changes.
- At least **180 days** for breaking removals affecting learner-facing flows (`/api/auth`, `/api/reports`, media).
- No endpoint is removed without at least one release cycle of `Deprecation` + `Sunset` headers.

---

## 3. Sunset headers (RFC 8594)

All deprecated/sunset responses SHOULD include:

```
Deprecation: true
Sunset: Sat, 31 Dec 2027 23:59:59 GMT
Link: <https://docs.abhyasos.example.in/api-deprecation-policy>; rel="deprecation"
```

Clients SHOULD:
- Read `Sunset` and alert operators when `now > sunset - 14 days`.
- Follow the `Link: rel="deprecation"` to this policy for migration steps.

PHP middleware should set these headers automatically for routes flagged deprecated in the route table (see `docs/api-idempotency.md` for where middleware hooks live).

---

## 4. Migration guidance

1. **Find deprecated calls:** grep client code for the legacy `/api/` base path; check responses for `Deprecation: true` / `Sunset` headers.
2. **Switch base path:** Replace `https://host/api/...` with `https://host/api/v1/...`; keep the same route shape where a v1 equivalent exists.
3. **Preserve auth:** v1 uses the same Bearer/session+CSRF auth as `/api` — no client auth change required.
4. **Test against staging:** Run `test:critical-flows`, `test:contracts`, and `test:cross-platform` against a staging deploy before cutting over.
5. **Rollback:** Keep the legacy `/api` client build available until the sunset date passes; revert base path if issues arise.
6. **Report breakage:** File an issue under `AbhyasOS/API` with the deprecated path, `Sunset` date observed, and affected clients.

---

## 5. Review & exceptions

- Deprecations are reviewed each release by the platform team.
- Exceptions (e.g. security fixes) may shorten the window; affected clients are notified by email/direct message and via release notes.
- This document is versioned alongside the API; changes require the same release-slice rule as feature changes (Phase 0.6).
