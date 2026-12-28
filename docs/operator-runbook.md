# Operator Runbook — AbhyasOS (Phase 11.5)

**Owner:** AbhyasOS Platform Team  
**Status:** Draft (sub-phase 11.5 — Extension boundaries and help)  
**Applies to:** PHP admin/learner API (`apps/php/`) and admin operations. Android: design/document only.

---

## 1. Common operations

| Operation | Runbook section |
|---|---|
| Deploy | §2 |
| Rollback | §3 |
| Backup / restore | §4 |
| Incident response | §5 |
| Cache clear | §6 |
| Rate-limit reset | §7 |

---

## 2. Deploy

### Preflight
1. Run `npm run test:critical-flows`, `test:contracts`, `test:cross-platform` against staging.
2. Confirm `php -l` passes on all changed PHP files.
3. Confirm the 11.5 checkbox is `[x]` in `docs/upgradation-plan.md` (this phase complete).
4. Check maintenance mode flag (`site_settings.maintenance_mode`) is not set, or schedule a maintenance window.
5. Review release notes (`docs/release-notes-template.md`) for migration steps and deprecations.

### Deploy steps
1. Tag the release (e.g. `v1.2.3`) and deploy the PHP app to the app server.
2. Run DB migrations (if any) — preflight checked on staging first.
3. Publish theme tokens/presets if part of this release (`POST /api/v1/theme/tokens/publish`, `/api/v1/theme/presets/publish`).
4. Verify `GET /api/v1/health` returns `ok`.
5. Verify `GET /api/v1/builder/schema` returns the expected widget allowlist (`docs/widget-interface-spec.md`).
6. Smoke test: login, builder save/preview/publish, theme publish, media upload.
7. Clear opcache/API cache if needed (§6).

### Post-deploy
- Monitor error logs (`RequestLogger`), latency metrics, and `Deprecation`/`Sunset` headers.
- Alert on `422` spikes on `/api/v1/builder` (schema regressions).

---

## 3. Rollback

Trigger: builder layout validation failures, theme publish breaking rendering, `422` spikes, or failed health checks.

1. Revert the PHP deploy to the previous release tag.
2. Revert theme tokens: `POST /api/v1/theme/tokens/restore-revision` (previous index).
3. Revert builder layouts: `GET /api/v1/builder/revisions` → `POST /api/v1/builder/restore`.
4. Clear cache (§6).
5. Re-run smoke tests.
6. Record the rollback in release notes §4 and the audit log.

Do not roll back for cosmetic-only issues; log and patch instead.

---

## 4. Backup / restore

### Trigger backup
- `POST /api/v1/backup/trigger` (auth: `manage_options`) → runs `deploy/backup-db.sh` (encrypted DB backup).
- Or run `deploy/backup-db.sh` directly on the server.

### Check backup status
- `GET /api/v1/backup/status` → last status (`ok`/`failed`/`running`), timestamp, path, size, encryption flag, integrity result, recovery time.

### Restore from backup
1. Identify the backup file (path + integrity result `ok`).
2. Restore the encrypted DB backup to the app server (restore drill per Phase 10.4).
3. Verify integrity before routing traffic back.
4. Confirm `GET /api/v1/health` returns `ok`.
5. Record the restore (actor, target, timestamp) in the audit log and incident timeline.

### Restore drills
- Scheduled restore rehearsal each release cycle; record recovery time and outcome.

---

## 5. Incident response

### Severity
- **SEV1:** Site down, auth broken, data loss risk. Page on-call immediately.
- **SEV2:** Builder/theme broken for admins, `422` spikes, media upload failures. Respond within business hours.
- **SEV3:** Cosmetic/help/docs issues. Next patch.

### Checklist
1. Acknowledge and open an incident timeline (actor, start time, severity).
2. Check `GET /api/v1/health` and `GET /api/v1/jobs` (job visibility, Phase 10.3).
3. Check error logs and `RequestLogger` for request IDs.
4. If a bad deploy: roll back (§3). If a bad backup: use the previous known-good backup (§4).
5. If rate-limited: reset rate limits (§7) only after confirming it's a false positive.
6. Clear cache if stale data is suspected (§6).
7. Communicate status to affected admins; post-mortem within 24h for SEV1/SEV2.
8. Preserve audit evidence (Phase 9.4: credential revocation, audit retention).

---

## 6. Cache clear

- PHP opcache: `opcache_reset()` (or reload php-fpm) after a deploy.
- API/file cache: short-TTL file caches (90 s dashboard overview; ETag/304 for builder/theme lists) self-expire; force-clear by bumping the deploy version (`GET /api/v1/deploy/version`).
- Browser cache: clients use ETag/304; hard-refresh (`Ctrl+F5`) clears per-client.

---

## 7. Rate-limit reset

Rate limits are enforced by `RateLimitMiddleware` (e.g. `media_upload`: 20 per 3600 s per IP; `api_global` on `/api/v1`).

### Reset (admin only, after confirming false positive)
- Identify the blocked IP/client from `RequestLogger` / rate-limit store.
- Clear the rate-limit counter for that key (middleware-specific; restart/flush the rate-limit store if a global reset is needed).
- Re-test the affected endpoint (`GET /api/v1/health`, `POST /api/admin/media/upload`).
- Log the reset in the audit log.

Do not reset rate limits to bypass abuse; confirm the client is legitimate first.

---

## 8. Reference

- `docs/widget-interface-spec.md` — widget/validator/module interfaces.
- `docs/extension-allowlists.md` — reviewed allowlists.
- `docs/in-context-help.md` — in-context help.
- `docs/release-notes-template.md` — release notes.
- `docs/api-deprecation-policy.md` — deprecation/sunset headers.
- Phase 10.2 observability (request IDs, structured logs), Phase 10.4 backup drills, Phase 9.4 secrets/incident readiness.
