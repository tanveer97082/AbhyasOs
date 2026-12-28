# AbhyasOS — One-Command Rollback (Phase 10.5)

This document describes the minimal rollback path for a failed deploy. Keep it
to one operator action where possible.

## Rollback steps

1. **Revert the code**
   ```bash
   git revert <bad-commit-sha> --no-edit
   git push origin main
   ```

2. **Down-migration (if a schema change was shipped)**
   - Reverse any `site_settings` writes introduced by the bad release
     (e.g. `deploy_version`, `db_version`, `ff_*` flags) by setting them back
     to their previous values or deleting the rows.
   - SQLite has no native `DOWNFROM`; apply the inverse `ALTER TABLE` /
     `DELETE FROM site_settings` statements manually from `database/schema.sqlite.sql`.

3. **Asset symlink switch**
   - If the deploy switched the live asset symlink (e.g. `public/assets/js/dist`
     or builder output), point it back at the previous release directory:
     ```bash
     ln -sfn /var/www/abhyasos/releases/previous/public/assets \
       /var/www/abhyasos/current/public/assets
     ```

4. **Verify rollback**
   ```bash
   curl -s https://<portal>/api/v1/deploy/version | jq .
   curl -s https://<portal>/api/v1/health | jq .
   ```
   Both should return `ok: true` / `ready: true` with the previous versions.

5. **Feature flags (fail closed)**
   - Any `ff_*` flag introduced by the bad release defaults off when missing, so
     a rollback that removes the flag row automatically disables the feature.

## What is NOT rolled back automatically

- User-generated data (notes, themes, builder layouts) written after the bad
  deploy is preserved — data rollback requires a restore from `database/backup_status.json`.

## Operator runbook

Run `git revert` first, then verify `/api/v1/deploy/version` and `/api/v1/health`
before notifying users. If the portal does not recover, restore the latest
encrypted backup from `database/backup_status.json`.
