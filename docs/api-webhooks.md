# Signed Webhooks — AbhyasOS

**Owner:** AbhyasOS Platform Team  
**Status:** Draft (Phase 11.4 — API & integration governance)  
**Applies to:** Outbound webhooks delivered by the PHP admin platform to subscriber URLs.

---

## 1. Signature scheme

Each webhook delivery is signed with **HMAC-SHA256** using a per-subscriber secret.

### Signing input
```
signed_payload = timestamp + "." + nonce + "." + body
signature      = HMAC_SHA256(secret, signed_payload)
```

- `timestamp` — Unix seconds when the webhook was dispatched (UTC).
- `nonce` — cryptographically random value, unique per delivery (prevents replay).
- `body` — raw request body (exact bytes sent).
- `secret` — per-subscriber webhook signing secret, generated at registration and shown once.

### Delivery headers

| Header | Value |
|--------|-------|
| `X-Abhyasos-Signature` | `t=<timestamp>,n=<nonce>,s=<hex-hmac-sha256>` |
| `X-Abhyasos-Timestamp` | Unix seconds (same as `t=`) |
| `X-Abhyasos-Nonce` | random nonce (same as `n=`) |
| `X-Abhyasos-Event` | event type, e.g. `report.resolved`, `backup.completed` |
| `X-Abhyasos-Id` | delivery attempt id (UUID) |
| `X-Abhyasos-Signature-Version` | `1` |
| `Content-Type` | `application/json` |
| `X-Request-Id` | echoed request ID for correlation |

### Example header

```
X-Abhyasos-Signature: t=1735689600,n=a1b2c3d4,s=9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
X-Abhyasos-Timestamp: 1735689600
X-Abhyasos-Nonce: a1b2c3d4
X-Abhyasos-Event: report.resolved
```

### Verification (subscriber)

1. Reconstruct `signed_payload = timestamp + "." + nonce + "." + raw_body`.
2. Compute `expected = HMAC_SHA256(secret, signed_payload)`.
3. Compare `expected` with `s=` from `X-Abhyasos-Signature` using constant-time comparison.
4. Reject if `timestamp` is older than the allowed skew (default **5 minutes**) — replay protection (see §4).
5. Reject if `nonce` was already seen within the TTL — replay protection.

---

## 2. Webhook registration

Subscribers register via an admin API (to be implemented):

```
POST /api/v1/admin/webhooks
Body: { url, events[], secret? }
Response: { id, url, events, secret (shown once), createdAt }
```

- `secret` — if omitted, the platform generates one; returned **once** at registration and never again. Rotate with `POST /api/v1/admin/webhooks/{id}/rotate`.
- `events` — allowlist of event types the subscriber wants (e.g. `report.resolved`, `content.published`, `backup.completed`).
- Only admin roles (`reports.manage`, `backup.manage`) may register webhooks (RBAC enforced).

### Supported events (Phase 11.4 scope)

- `report.resolved` — a moderation report was approved/rejected/resolved.
- `content.published` — a chapter/notice moved to published.
- `backup.completed` / `backup.failed` — backup export/import outcome.
- `settings.changed` — admin settings updated.
- `user.banned` / `user.role-changed` — RBAC change.

---

## 3. Delivery & retry

- Deliveries are made as POST to the subscriber URL with the signed JSON body.
- On non-2xx or timeout, the platform retries with exponential backoff + jitter (see `docs/api-retries-replay.md`).
- Max attempts: 5 (configurable). Backoff: `min(2^attempt * base + jitter, cap)` where base ≈ 10s, cap ≈ 15min.
- A delivery is considered failed after max attempts; it is surfaced in admin job alerts (Phase 10.3) and the `X-Abhyasos-Id` lets subscribers correlate attempts.
- Idempotency key on deliveries: subscribers should dedup by `X-Abhyasos-Id` + `X-Abhyasos-Nonce` so retries do not double-process an event (see replay protection §4).

---

## 4. Replay protection (nonce + short TTL)

Every webhook carries a `nonce` and `timestamp`. Subscribers must:

1. Maintain a short-lived seen-nonce store (Redis/DB, TTL = max skew + delivery window, default **10 minutes**).
2. On each delivery, check whether the nonce was already processed within the TTL:
   - If yes → reject as replay (`409`), do not re-process.
   - If no → record nonce + process.
3. Reject deliveries whose `timestamp` is older than `now - maxSkew` (default 5 min) — guards against delayed replay of old signed payloads.

Together with HMAC verification (§1), this ensures:
- **Authenticity** — only holders of the secret can produce valid signatures.
- **Integrity** — body/timestamp/nonce cannot be altered without invalidating the HMAC.
- **Replay resistance** — a captured delivery cannot be re-sent later (nonce + TTL) nor within the window (seen-nonce store).

---

## 5. Security notes

- Webhook secrets never travel in URLs or logs; store hashed or encrypted at rest.
- Use HTTPS-only subscriber URLs; the platform validates the URL scheme at registration.
- The `X-Abhyasos-Signature` value is the sole source of truth for `t`, `n`, `s`; do not trust duplicated headers.
- Rotate secrets on suspected compromise; old signatures become invalid immediately.
