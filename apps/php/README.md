# AbhyasOS Pure PHP 8.3+ Portal & API

Zero-framework, PSR-4 PHP 8.2/8.3+ backend and modular template frontend designed for **Oracle Cloud Free Tier (Ubuntu 24.04 + Nginx + PHP-FPM + SQLite/MySQL)** behind **Cloudflare DNS & SSL**.

## Quick Deploy on Ubuntu 24.04 (or Ubuntu 22.04)

```bash
# Ubuntu 24.04 (PHP 8.3-FPM)
sudo apt update && sudo apt install -y nginx php8.3-fpm php8.3-sqlite3 php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl sqlite3
# Note: On Ubuntu 22.04, substitute php8.2-* packages and use php8.2-fpm.sock in nginx-abhyasos.conf.

sudo mkdir -p /var/www/abhyasos
sudo rsync -av apps/php/ /var/www/abhyasos/
sudo chown -R www-data:www-data /var/www/abhyasos/database /var/www/abhyasos/data
```

1. Copy `.env.example` to `.env` and set a strong `JWT_SECRET` (plus production `APP_URL`, `INVITE_BASE_URL`, and `CORS_ALLOWED_ORIGINS` if serving Capacitor apps):
   ```bash
   cp /var/www/abhyasos/.env.example /var/www/abhyasos/.env
   openssl rand -hex 32   # paste into JWT_SECRET=
   ```
   Keep `TRUST_CF_HEADER=0` when Nginx restores `CF-Connecting-IP` via `set_real_ip_from` + `real_ip_header`, and keep `PASSWORD_RESET_DEV_RETURN_TOKEN=0` in production.

2. For **SQLite** (default): tables auto-create on first request using `database/schema.sqlite.sql`.
3. For **MySQL 8.0+** (recommended for multi-user concurrency): set `DB_DRIVER=mysql`, `DB_USER`, `DB_PASS`, and run:
   ```bash
   mysql -u abhyasos -p abhyasos < /var/www/abhyasos/database/schema.sql
   ```

4. Sync full chapter JSONs, question banks, and model papers from R2/CDN, rebuild minified assets, and verify completeness:
   ```bash
   cd /var/www/abhyasos
   bash deploy/setup-notes-data.sh --from-r2
   # Or copy from a local tree:
   # bash deploy/setup-notes-data.sh /path/to/notes_data
   ```
   From the repository root, rebuild minified JS/CSS (`dist/`) and run the data verifier against `subjects_index.json` and `model_papers/index.json`:
   ```bash
   npm run build:php
   npm run verify:php
   # Or target a deployed directory directly:
   php scripts/verify-php-data.php --notes-data-dir /var/www/abhyasos/data/notes_data
   ```

5. Enable Nginx config from `deploy/nginx-abhyasos.conf`, configure **Cloudflare Full (Strict) SSL + Real-IP**:
   - In Cloudflare Dashboard → **SSL/TLS → Origin Server**, create an Origin Certificate and save it to `/etc/ssl/cloudflare/abhyasos.pem` and `/etc/ssl/cloudflare/abhyasos.key` (`chmod 600`).
   - Uncomment the `listen 443 ssl http2;` block in `deploy/nginx-abhyasos.conf` (Cloudflare IPv4/IPv6 `set_real_ip_from` + `real_ip_header CF-Connecting-IP;` are preconfigured).
   - Set Cloudflare SSL/TLS mode to **Full (strict)**, then test & reload Nginx:
     ```bash
     sudo cp /var/www/abhyasos/deploy/nginx-abhyasos.conf /etc/nginx/sites-available/abhyasos
     sudo ln -sf /etc/nginx/sites-available/abhyasos /etc/nginx/sites-enabled/abhyasos
     sudo nginx -t && sudo systemctl reload nginx
     ```

6. Set up automated daily database backups (14-day retention) with `deploy/backup-db.sh`:
   ```bash
   sudo chmod +x /var/www/abhyasos/deploy/backup-db.sh
   (sudo crontab -l 2>/dev/null; echo "0 3 * * * /var/www/abhyasos/deploy/backup-db.sh >> /var/log/abhyasos-backup.log 2>&1") | sudo crontab -
   ```

## First-Run Admin Setup

Visit `/admin` on your fresh deployment to claim the first administrator account (or set `ADMIN_SETUP_TOKEN` in `.env` beforehand to require a token during setup). Once an admin exists, the setup route locks automatically.

## Endpoints

- `GET /api/health`
- `GET /api/subjects[?class=class12]` (ETag + gzip)
- `GET /api/taxonomy[?class=class12&subject=physics]` (ETag + gzip)
- `GET /api/chapter?class=class12&subject=physics&id=1[&topicId=...&tier=foundation|board|neet|jee]` (ETag + gzip)
- `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me`
- `GET /api/progress` · `POST /api/progress/sync`
- `POST /api/quiz/generate` · `POST /api/quiz/generate-from-paper` · `POST /api/quiz/submit`
- `POST /api/team/create` · `POST /api/team/join` · `GET /api/team/{code}`
- `GET /api/admin/overview` (admin only)
- `GET /api/feeds/app-release` (cached GitHub Releases metadata; keeps CSP `connect-src 'self'` strict)

For remaining deployment/verification items, see [../../README.md](../../README.md#part-4--php-portal-appsphp-verification--deployment).
