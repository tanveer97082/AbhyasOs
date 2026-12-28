# API Idempotency — AbhyasOS

**Owner:** AbhyasOS Platform Team  
**Status:** Draft (Phase 11.4 — API & integration governance)  
**Applies to:** All state-changing API endpoints (POST/PUT/PATCH/DELETE).

---

## 1. Goal

State-changing requests must be safely retryable. If a client retries the same mutation (e.g. after a network timeout), the server must not execute the side effect twice. This is achieved with an **`Idempotency-Key`** request header plus server-side dedup state.

---

## 2. Idempotency-Key header

```
Idempotency-Key: <client-generated UUID, max 128 chars>
```

- Sent by the client on state-changing requests (`POST /reports/submit`, `POST /admin/users`, `POST /admin/content/chapter-autosave`, etc.).
- The key identifies the *logical operation*, not the HTTP request. The same key reused for the same endpoint returns the **prior result** instead of re-executing.
- A new key (or no key) on a state-changing endpoint executes normally.
- Idempotency keys are scoped per endpoint + client (hashed with the authenticated user / API key), so two different users can use the same key safely.

### Where to enforce (PHP)

Add a lightweight middleware check before the route handler, e.g. in `apps/php/src/Middleware/` next to `RateLimitMiddleware`:

```php
// Pseudocode — not enforced yet (documentation of where to hook).
IdempotencyMiddleware::check(string $endpoint, string $key): ?array
```

Hook points:
- `apps/php/public/index.php` — in the `/api` and `/api/v1` middleware chains, right after `RequestIdMiddleware::resolve()`.
- Per-controller guard: controllers that need stronger guarantees can call `IdempotencyMiddleware::check()` directly (reports already do dedup at the controller layer, see below).

Existing rate-limit/CSRF middleware pattern to follow: see `RateLimitMiddleware.php` and `RequestIdMiddleware.php`.

---

## 3. Existing dedup reference: reports (24h)

`AdminController::submitReport()` (`POST /api/reports/submit`) already implements 24h dedup:

- Same `reporter_id` + same `target_type` + same `subject_id` + same `chapter_id` + same `item_ref` within `created_at >= datetime('now', '-1 day')` → returns the existing report with `duplicate: true` instead of inserting a new one.

This is **operation-level dedup** keyed on business fields (not an `Idempotency-Key` header). It is the model for how idempotency should behave; the header-based approach generalizes it to all mutations.

Response shape for a duplicate:
```json
{
  "ok": true,
  "duplicate": true,
  "reportId": 123,
  "status": "pending",
  "message": "You already reported this item. It is being reviewed.",
  "deepLink": "..."
}
```

---

## 4. Recommended server behavior

1. On receiving `Idempotency-Key: K` for endpoint `E` from client `C`:
   - Look up stored result for `(C, E, K)`.
   - If found → return stored status code + body (do not re-run handler).
   - If not found → run handler, store `(status, body)` keyed by `(C, E, K)` with TTL (default 24h), return handler's response.
2. If the same key is used with a **different body** on the same endpoint → return `409 Conflict` (client error: key reused for a different operation).
3. Storage: in-memory for single-process deploys, Redis/DB table `idempotency_keys(key, endpoint, status, body, created_at, expires_at)` for multi-instance.
4. GET/HEAD/OPTIONS are safe and idempotent by HTTP definition; the header is ignored on them.

---

## 5. Client guidance

- Generate one UUID per logical mutation; reuse it on retries.
- Send `Idempotency-Key` on every retry of a state-changing call until a non-5xx response is received.
- Do not reuse a key for a different payload; the server may answer `409`.
- Combine with retry-with-backoff (see `docs/api-retries-replay.md`) and replay protection nonces for webhooks.
