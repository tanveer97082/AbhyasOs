# AbhyasOS Pure PHP 8.2+ Portal & API

Zero-framework, PSR-4 PHP 8.2+ backend and modular template frontend designed for **Oracle Cloud Free Tier (Ubuntu + Nginx + PHP-FPM + SQLite/MySQL)**.

## Quick Deploy on Ubuntu 22.04 / 24.04

```bash
sudo apt update && sudo apt install -y nginx php8.2-fpm php8.2-sqlite3 php8.2-mysql php8.2-mbstring php8.2-xml php8.2-zlib
sudo mkdir -p /var/www/abhyasos
sudo rsync -av apps/php/ /var/www/abhyasos/
sudo chown -R www-data:www-data /var/www/abhyasos/database /var/www/abhyasos/data
```

1. Copy `.env.example` to `.env` and set a strong `JWT_SECRET`:
   ```bash
   cp /var/www/abhyasos/.env.example /var/www/abhyasos/.env
   openssl rand -hex 32   # paste into JWT_SECRET=
   ```
2. For **SQLite** (default): tables auto-create on first request using `database/schema.sqlite.sql`.
3. For **MySQL 8.0+**: set `DB_DRIVER=mysql`, `DB_USER`, `DB_PASS`, and run:
   ```bash
   mysql -u abhyasos -p abhyasos < /var/www/abhyasos/database/schema.sql
   ```
4. Sync full chapter JSONs and `practice_bank`:
   ```bash
   bash deploy/setup-notes-data.sh /path/to/notes_data
   ```
5. Enable Nginx config from `deploy/nginx-abhyasos.conf` and reload Nginx.

## First-Run Admin Setup

Visit `/admin` on your fresh deployment to claim the first administrator account (or set `ADMIN_SETUP_TOKEN` in `.env` beforehand to require a token during setup). Once an admin exists, the setup route locks automatically.

## Endpoints

- `GET /api/health`
- `GET /api/subjects[?class=class12]` (ETag + gzip)
- `GET /api/taxonomy[?class=class12&subject=physics]` (ETag + gzip)
- `GET /api/chapter?class=class12&subject=physics&id=1[&topicId=...&tier=foundation|board|neet|jee]` (ETag + gzip)
- `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me`
- `GET /api/progress` · `POST /api/progress/sync`
- `POST /api/quiz/generate` · `POST /api/quiz/submit`
- `POST /api/team/create` · `POST /api/team/join` · `GET /api/team/{code}`
- `GET /api/admin/overview` (admin only)
