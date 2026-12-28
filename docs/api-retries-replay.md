# Retries & Replay Protection — AbhyasOS

**Owner:** AbhyasOS Platform Team  
**Status:** Draft (Phase 11.4 — API & integration governance)  
**Applies to:** Client-side retries of failed API calls, server-side webhook delivery retries, and replay protection for webhooks/mutations.

---

## 1. Retry with backoff (client + server)

Both clients and the platform's webhook delivery use **exponential backoff with jitter** so retries do not thundering-herd a recovering service.

### Backoff formula

```
delay = min(base * 2^attempt + jitter, cap)
jitter = random(0, jitterMax)      // e.g. 0–1s
```

Recommended defaults:
- `base` = 1 second (first retry after ~1s)
- `cap` = 60 seconds
- `maxAttempts` = 5
- `jitterMax` = 1 second (full jitter within that range)

### When to retry

| Condition | Retry? | Notes |
|-----------|--------|-------|
| `429 Too Many Requests` | Yes | Honor `Retry-After` header if present; otherwise backoff. |
| `500/502/503/504` | Yes | Server errors / transient. |
| `408 Request Timeout` | Yes | Client timeout; retry idempotently. |
| Network error / DNS / TLS | Yes | Transient connectivity. |
| `400/401/403/404/422` | No | Client errors — do not blindly retry. |
| `409 Conflict` | No (mostly) | May indicate idempotency-key reuse — inspect body before retrying. |

### Idempotency keys + retries

Every retry of a **state-changing** call must send the same `Idempotency-Key` so the server returns the prior result instead of re-executing (see `docs/api-idempotency.md`). Safe reads (GET/HEAD) are naturally idempotent and need no key.

---

## 2. Existing retry patterns in the codebase

- **Phase 8.2 (Low-bandwidth / offline UX):** retry/resume on slow networks, compressed media, loading/error states.
- **Phase 10.3 (Job visibility):** backup, sync, publish, feed-refresh jobs track last status and retries with actionable alerts.
- **Phase 11.1 / 11.3:** `test-critical-flows.mjs` and `test-cross-platform.mjs` exercise API error/retry cases end-to-end over HTTP.
- **Reports dedup (24h):** `AdminController::submitReport()` returns an existing report when the same user re-reports the same target within 24h — an idempotency-by-business-fields model (see `docs/api-idempotency.md`).

These patterns are **documented**, not yet centralized into a single retry library; Phase 11.4 captures them as policy and points to where enforcement can be added.

---

## 3. Replay protection for webhooks / mutations

Replay = an attacker (or a misbehaving client) re-sending a previously valid request to cause a duplicate side effect.

### A. Webhook replay protection

Each outbound webhook carries:
- `X-Abhyasos-Nonce` — unique random nonce per delivery.
- `X-Abhyasos-Timestamp` — dispatch time.
- `X-Abhyasos-Signature` — HMAC-SHA256 over `timestamp.nonce.body`.

Subscriber enforcement (see `docs/api-webhooks.md` §4):
1. Verify HMAC (authenticity + integrity).
2. Reject `timestamp` older than `now - maxSkew` (default 5 min).
3. Reject if `nonce` already seen within TTL (default 10 min) using a seen-nonce store.

This guarantees a captured webhook cannot be replayed later, and a duplicate delivery within the window is deduplicated.

### B. Mutation replay protection (API clients)

For state-changing API mutations (e.g. `POST /reports/submit`, `POST /admin/users`):

1. **Idempotency-Key header** — the primary replay guard (see `docs/api-idempotency.md`). Same key + same endpoint → prior result, no re-execution.
2. **Short-lived nonce for high-impact mutations** (optional, future): for actions like credential rotation, secret rotation, user ban, the client may send `X-Idempotency-Nonce` + `X-Request-Timestamp`; the server stores seen nonces with a short TTL (e.g. 5 min) keyed by user + endpoint to reject exact replays even when the idempotency key is absent.
3. **Server-side nonce store:** table `replay_nonces(nonce, user_id, endpoint, created_at, expires_at)`, cleaned up by TTL.

---

## 4. Where to add enforcement (PHP)

Hook candidates in `apps/php/public/index.php` middleware chain (after `RequestIdMiddleware::resolve()`):

- **Idempotency:** `IdempotencyMiddleware::check($endpoint, $key)` before the route handler; store result keyed by `(user, endpoint, key)`.
- **Replay nonces:** `ReplayMiddleware::check($nonce, $timestamp)` for mutation routes flagged as high-impact; reject `409` on seen/expired nonce.
- **Rate limit:** existing `RateLimitMiddleware::check('api_global')` continues to bound request volume independently.

No PHP files were modified for 11.4; these are documented hook points for the next implementation phase.

---

## 5. Validation

```
npm run test:critical-flows   # exercises API error/retry cases end-to-end
npm run test:contracts        # contract checks
npm run test:cross-platform   # API error/retry cases on PHP + Android
php -l apps/php/src/...       # syntax-check any new PHP middleware
```

See `docs/api-retries-replay.md` validation notes and the package.json script added in Phase 11.4 (`api:validate-openapi`).
