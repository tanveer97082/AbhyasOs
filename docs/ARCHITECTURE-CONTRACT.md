# Architecture Contract — Web / App / Worker / R2 Linking

Created: 2026-12-21 (Split Roadmap Phase 1)
Single source of truth for how the three deployables link to each other.

## Endpoints (production)

| Consumer | Endpoint | Purpose |
|---|---|---|
| Website + App | `GET https://abhyasos.dpdns.org/api/content/<key>` | Notes JSON, OTA manifest |
| Website + App | `GET https://abhyasos.dpdns.org/r2/<key>` | PDFs / ebooks (same bucket) |
| Admin only | `PUT https://abhyasos.dpdns.org/api/content/publish?path=<key>` | Publish to R2 (Firebase token + admin role) |
| Website + App | `POST https://abhyasos.dpdns.org/api/content/otp/whatsapp` | WhatsApp OTP delivery (Meta token = Worker secret) |
| Health | `GET https://abhyasos.dpdns.org/api/content/health` | `{ok:true,...}` — must return JSON, not HTML |

## Single config source

Priority (highest first):

1. Build-time env: `VITE_CONTENT_API_URL`, `VITE_R2_PUBLIC_URL`
   (see `.env.example`; consumed in `src/services/cloudflareContentService.ts`)
2. Runtime admin override: Firestore `app_config/content_cdn`
   (`workerApiUrl`, `r2PublicUrl`, `cacheTtlHours`, `enableEdgeCache`)
3. Hardcoded production defaults:
   `https://abhyasos.dpdns.org/api/content` + `https://abhyasos.dpdns.org/r2`

`otpService.ts` imports `DEFAULT_WORKER_API_URL` directly (WhatsApp OTP
endpoint is derived from it). Portal/App copies of the defaults
(`examPackUiShared.ts`, `portalRuntime.js` via `portalEdgeCdnConfig()`) are
literals that must always equal the defaults above — they cannot import the
Firebase-backed content service (portal bundle constraint). When changing a
default, change it everywhere and re-run `sync-and-manifest --check`.

## R2 key format

- Canonical: `notes_data/<subject>/chNN.json`, `notes_data/practice_bank/...`
- Shorthand accepted by Worker: `biology/ch01.json` → `notes_data/biology/ch01.json`
- `ebooks/…`, `ota/…`, `ota_manifest.json`, `update_router.json` keep literal keys.

## Fetch order (offline-safe)

1. Worker `/api/content/<key>`
2. R2 `/r2/<key>`
3. Local bundled `./notes_data/<key>` (web) / APK assets (app)

Apps must never hard-fail when the network or Worker is down — bundled
copy is the safety net (offline-first).

## Cache TTL

- Default: `cacheTtlHours = 168` (7 days) — `DEFAULT_CONTENT_CDN_CONFIG` in
  `cloudflareContentService.ts`; admin override via Firestore
  `app_config/content_cdn.cacheTtlHours`; every consumer clamps to **1–720 h**.
- Web stores hits in IndexedDB (`abhyasos_edge_content_v1`) and CacheStorage
  (`abhyasos-edge-cdn-v1`, `X-Abhyas-Cached-At` header); portal copies use
  CacheStorage (`abhyasos-edge-content-v1`, same header).
- Fresh (< TTL): served from cache, no network. Expired/absent: refetch
  Worker → R2 → local and re-cache.
- All network candidates fail: stale cached copy (any age) is served if one
  exists — the offline safety net; otherwise the fetch fails/returns null.
- `enableEdgeCache: false` (Firestore) skips cache reads/writes entirely
  (portal copies then go straight to the local bundled copy).

## Publish

- Script: `node scripts/publish-r2.mjs` (source: `android/.../assets/notes_data/`)
- Modes: `--dry-run`, `--only <subject>`, `--file <path>`, `--full` (+ manifests)
- Auth: admin Firebase ID token (`FIREBASE_ID_TOKEN` env or `--token`);
  Worker verifies RS256 + admin allowlist / Firestore `role == "admin"`, fail-closed.

## OTA update channel

- App checks Worker for new signed `ota_manifest.json` (EC P-256, verified
  natively by `OtaBundleManager`), downloads changed files, keeps bundled
  copy as offline fallback. New content must be visible without a new APK.
- **Decision (2026-12-21):** content OTA retire hoga; uski jagah **class-bundle
  download** aayega (catalog `bundles/index.json` via Worker, per-file SHA-256,
  user-chosen per-class download). Full design + migration steps:
  `docs/CLASS-BUNDLE-DESIGN.md`. Dual-run period me OTA aur bundles dono chalte
  hain; switch-off tabhi jab Phase 2/3 (routing + R2 seed) live ho.
