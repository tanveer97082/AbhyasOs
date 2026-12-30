# AbhyasOS — Deployment & Local Verification Guide

This guide covers everything that cannot run inside the cloud sandbox: **Cloudflare R2 / Worker publishing**, **Oracle Cloud Free Tier (PHP Portal) deployment**, **local Firebase Auth/Firestore emulators**, **Android Gradle checks**, and **PHP CLI checks**.

---

## 1. Local Verification Scripts

### Android Gradle / SDK (JDK 17 + Android SDK 35)
```bash
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$ANDROID_HOME/platform-tools:$PATH"

# Unit tests (including ClassBundleManagerTest & GitHubUpdaterTest) + debug lint
npm run verify:android

# Rebuild web/portal assets first, then test + lint
bash scripts/verify-android-local.sh --with-web

# Release lint + APK (requires keystore env vars)
KEYSTORE_FILE=/path/release.jks KEYSTORE_PASSWORD=... KEY_ALIAS=... KEY_PASSWORD=... \
  bash scripts/verify-android-local.sh --release
```
- GitHub Actions automatically runs unit tests & debug lint on PRs/pushes via `.github/workflows/android-checks.yml` (no signing secrets needed) and builds/publishes signed APKs via `.github/workflows/build-apk.yml`.

### PHP CLI (PHP 8.2/8.3 + `pdo_sqlite`, `sqlite3`, `mbstring`, `xml`)
```bash
# Full syntax sweep, data parity check, minified asset build, JS check, + /api/health smoke test
npm run verify:php:local

# Or run without temporary php -S server
bash scripts/verify-php-local.sh
```
- GitHub Actions runs this automatically via `.github/workflows/php-ci.yml`.

### Live Firebase Auth & Firestore Emulators (JDK 21+ & `firebase-tools`)
```bash
npm install -g firebase-tools@13

# 1) Firestore security rules unit tests (SEC-22)
npm run test:rules:emulator

# 2) Full Playwright E2E suite against live Auth (9099) + Firestore (8080) emulators
npm run test:e2e:emulator

# 3) Or run the combined helper script (checks JDK 21+ & CLI first)
bash scripts/test-emulators-local.sh --e2e

# 4) Manual interactive emulator session
npm run emulator:start
```
- **Safety:** `VITE_USE_AUTH_EMULATOR=1` is ignored unless running on `localhost` / `127.0.0.1`. Never set it in production builds.

---

## 2. Cloudflare Worker & R2 Publishing

### One-Time Setup
1. Copy `services/content-api/.env.example` as a reference and authenticate:
   ```bash
   npx wrangler login
   npx wrangler r2 bucket create abhyasos-content
   ```
2. Set Worker secrets (only if WhatsApp OTP is enabled):
   ```bash
   npx wrangler secret put META_WHATSAPP_TOKEN --config services/content-api/wrangler.toml
   npx wrangler secret put META_WHATSAPP_PHONE_ID --config services/content-api/wrangler.toml
   npx wrangler secret list --config services/content-api/wrangler.toml
   ```
3. Deploy the Worker (`abhyasos-content-api`):
   ```bash
   npm run cf:deploy
   curl -fsS https://abhyasos.dpdns.org/api/content/health
   ```

### Publishing Content Updates to R2
Always keep a clean backup of your full `notes_data` folder (e.g., `$TMPDIR/notes-raw`) and work on a copy (`$TMPDIR/notes-publish`).

```bash
# Step 1: Safe dry-run (checks tags, audits quality, builds bundles/index.json, lists files — NO upload)
PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" bash scripts/publish-r2-local.sh --dry-run

# Step 2: Live publish (requires an admin Firebase ID token)
PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" \
FIREBASE_ID_TOKEN="<paste-admin-firebase-id-token>" \
bash scripts/publish-r2-local.sh --apply

# Step 3: Verify live R2 catalog integrity independently anytime
npm run verify:content -- --live
```

---

## 3. Oracle Cloud Free Tier Deployment (PHP Portal)

Target OS: **Ubuntu 24.04 LTS** (PHP 8.3-FPM + Nginx + SQLite).

### Step A — Server Packages
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx php8.3-fpm php8.3-sqlite3 php8.3-mbstring php8.3-xml php8.3-curl curl unzip
```

### Step B — Upload App & Configure `.env`
```bash
sudo mkdir -p /var/www/abhyasos
# Copy apps/php/* to /var/www/abhyasos/ (e.g., via rsync or git)
sudo chown -R www-data:www-data /var/www/abhyasos
cd /var/www/abhyasos

sudo cp .env.example .env
# Generate a strong JWT secret:
openssl rand -hex 32
sudo nano .env
```
Required production values in `/var/www/abhyasos/.env`:
```env
APP_ENV=production
APP_URL=https://abhyasos.dpdns.org
INVITE_BASE_URL=https://abhyasos.dpdns.org
DB_DRIVER=sqlite
DB_SQLITE_PATH=database/abhyasos.sqlite
JWT_SECRET=<paste-64-char-hex-secret>
CORS_ALLOWED_ORIGINS=https://abhyasos.dpdns.org
TRUST_CF_HEADER=0
PASSWORD_RESET_DEV_RETURN_TOKEN=0
```

### Step C — Sync Full Notes Data (SHA-256 Verified from R2)
```bash
sudo -u www-data R2_BASE_URL=https://abhyasos.dpdns.org/api/content \
  bash /var/www/abhyasos/deploy/setup-notes-data.sh --from-r2
```

### Step D — Cloudflare Origin Certificate & Nginx
1. In **Cloudflare Dashboard → SSL/TLS → Origin Server**, create a 15-year Origin Certificate for `abhyasos.dpdns.org` and `*.abhyasos.dpdns.org`.
2. Save on the VM:
   ```bash
   sudo mkdir -p /etc/ssl/cloudflare
   sudo nano /etc/ssl/cloudflare/abhyasos.pem
   sudo nano /etc/ssl/cloudflare/abhyasos.key
   sudo chmod 600 /etc/ssl/cloudflare/abhyasos.key
   ```
3. Install `apps/php/deploy/nginx-abhyasos.conf` (replace `server_name` if using a custom domain, uncomment the HTTPS `server { listen 443 ssl http2; ... }` block for Full Strict SSL):
   ```bash
   sudo cp /var/www/abhyasos/deploy/nginx-abhyasos.conf /etc/nginx/sites-available/abhyasos
   sudo ln -sf /etc/nginx/sites-available/abhyasos /etc/nginx/sites-enabled/abhyasos
   sudo rm -f /etc/nginx/sites-enabled/default
   sudo nginx -t && sudo systemctl reload nginx && sudo systemctl restart php8.3-fpm
   ```
4. In **Cloudflare Dashboard**:
   - **DNS**: Proxied (orange cloud) `A` record pointing to your Oracle VM public IP.
   - **SSL/TLS**: Set mode to **Full (strict)**.
   - Ensure Oracle Cloud **Security List / Ingress Rules** and VM `ufw`/firewall allow TCP ports `80` and `443`.

### Step E — Daily Database Backup Cron
```bash
sudo chmod +x /var/www/abhyasos/deploy/backup-db.sh
# Add to root crontab (`sudo crontab -e`):
0 3 * * * /var/www/abhyasos/deploy/backup-db.sh >> /var/log/abhyasos-backup.log 2>&1
```

### Step F — Live Smoke Test Checklist
```bash
curl -fsS https://abhyasos.dpdns.org/api/health
```
Verify manually in browser:
- Login/logout cookies have `Secure; HttpOnly; SameSite=Lax`.
- CSRF protection rejects forged POST requests.
- Chapter load works offline after first open (Service Worker caches chapter, NOT `/api/auth/me`).
- CBT submit, Mistake Book, Team Invite link, and Admin panel load cleanly.
- Multi-viewport check (`320×568`, `390×844`, `844×390`, `768×1024`, `1280×800`, `1600×900`) and print preview (`media: 'print'`).
