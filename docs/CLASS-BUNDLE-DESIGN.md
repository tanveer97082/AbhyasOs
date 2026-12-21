# Class Bundle Design — OTA ki jagah class-wise bundle download

Status: DECISION (2026-12-21) — B1 foundation + B3 portal (app) library implemented & shipped;
B2 cancelled by owner decision (website has no download UI — it reads live from R2;
IDB+CacheStorage cache system already in place). B4 OTA switch-off done; B5b code+signing cleanup done; APK seed-shrink done 2026-12-21 (owner-directed).
Supersedes: `docs/SPLIT-ROADMAP.md` Phase 5 ka OTA-based approach.
Decision: Jab saara course content Cloudflare (Worker/R2) par hai, GitHub-raw
OTA sync ki zaroorat nahi. Student **apni class ka bundle download** karega —
ek baar online, phir poora course offline. Update aaye to sirf changed files
dobara download honge.

---

## 1. Pehle vs Ab

| | Pehle (OTA) | Ab (Class Bundles) |
|---|---|---|
| Content source | `raw.githubusercontent.com` (repo) | Apna Worker/R2 (`/api/content/*`) — Phase 1 config source |
| Sync model | App-start par poora manifest compare, silent poora-bundle update | User library se bundle choose kare; sirf wahi class download |
| Trust | EC P-256 signed manifest + CI signing keys | HTTPS same-origin index + per-file SHA-256 (index admin-auth publish se aata hai) |
| Download control | Button hai par poora bundle hamesha | Per-class size/progress/delete; NEET bank jaisa bada addon alag confirm |
| APK size | Saara `notes_data` bundled (164 MB) | Migration ke baad core-seed only; baki on-demand |
| Portal UI update | OTA bundle shadow se bina APK | APK release se (portal OTA bhi band hoga B4 par) |

App-update channel (`update_router.json` → naya APK prompt) **bundle system se
alag hai aur rahega** — woh content nahi, app version route karta hai.

## 2. Bundle Catalog (generated 2026-12-21, index v2026.12.21-3)

Source: `android/app/src/main/assets/notes_data/` — 1,183 files, 164.1 MB.
Generator: `node scripts/build-bundle-index.mjs` → `bundles/index.json` (228 KB).
Har file exactly ek bundle ki hai (uncovered = generator warning).

| Bundle id | Title | Files | Size | Note |
|---|---|---:|---:|---|
| `core` | Core Index | 6 | 0.8 MB | `subjects_index.json`, taxonomy, official feeds — hamesha auto |
| `class6` | Class 6 | 102 | 4.7 MB | |
| `class7` | Class 7 | 111 | 5.3 MB | |
| `class8` | Class 8 | 112 | 5.4 MB | |
| `class9` | Class 9 | 118 | 5.4 MB | |
| `class10` | Class 10 | 118 | 5.6 MB | |
| `class11` | Class 11 | 218 | 7.4 MB | |
| `class12` | Class 12 (BSEB Inter) | 181 | 14.0 MB | `class12/` (arts) + top-level subject folders (`physics/`, `biology/`…) + `subject_physics.json` |
| `class12cbse` | Class 12 CBSE | 95 | 9.0 MB | |
| `practice-bank` | Practice Bank (MCQ) | 79 | 16.7 MB | Addon |
| `model-papers` | Model Papers | 31 | 11.6 MB | Addon |
| `neet-jee-bank` | NEET / JEE Question Bank | 12 | 78.0 MB | Addon — bada, Wi-Fi confirm zaroori |

Grouping logic: folder-prefix. Top-level subject folders Class 12 BSEB hain —
`subjects_index.json` ke chapter paths iski confirmation hain
(`"f": "physics/ch01.json"`, units I–IX, 70 marks = Inter 2nd year NCERT).

## 3. Bundle Index Format + Pipeline

```json
{
  "schema": 1,
  "version": "2026.12.21-3",
  "generatedAt": "2026-12-21T…",
  "totalFiles": 1183, "totalBytes": 171855000,
  "uncoveredFiles": [],
  "bundles": [{
    "id": "class10", "title": "Class 10", "titleHi": "कक्षा 10", "kind": "class",
    "prefixes": ["notes_data/class10/"],
    "fileCount": 118, "totalBytes": 5900000,
    "files": [{ "path": "notes_data/class10/physics/ch01.json", "sha256": "…", "bytes": 12345 }]
  }]
}
```

- **Generate:** `node scripts/build-bundle-index.mjs` (+ `--check` CI gate:
  committed index source tree se match kare). Version abhi
  `ota_manifest.json` ki `bundleVersion` se lockstep me aata hai; OTA retire
  hone par `--version` ya date-based hoga.
- **Publish:** `publish-r2.mjs --full` ab `bundles/index.json` bhi upload
  karta hai (key `bundles/index.json` → app fetch:
  `GET /api/content/bundles/index.json`).
- **Integrity:** per-file SHA-256 index me; index khud admin-auth publish +
  HTTPS origin se. EC signing drop — GitHub raw ab trust chain me hai hi nahi.

## 4. Download Flow — Web (service API design, B2)

`src/services/cloudflareContentService.ts` me naye exports:

```ts
fetchBundleCatalog(): Promise<BundleIndex>
  // GET {workerApiUrl}/bundles/index.json — no-store fetch; offline par
  // cached copy fallback. 228 KB, library open / app start par ek baar.

getInstalledBundles(): Record<string, InstalledBundle>
  // localStorage key: abhyasos_class_bundles_v1
  // InstalledBundle = { version, downloadedAt, fileCount, totalBytes,
  //                     hashes: Record<path, sha256> }

downloadClassBundle(bundleId, { onProgress(done,total,bytes,path), signal })
  // Per file: raw fetch (Worker → R2) → SHA-256(raw bytes) vs index →
  // JSON.parse → existing cache writers (IDB + CacheStorage, export needed).
  // Record har verified file par persist → cancel/resume safe:
  // pehle se recorded+matching-hash files skip.
  // Note: edge cache ki stored copy JSON.stringify(parse) hai isliye
  // hash-check hamesha raw network bytes par hoga, cache body par nahi.

checkBundleUpdates(): Promise<Array<{bundleId, changedFiles, changedBytes}>>
  // Catalog vs installed.hashes diff. Version sirf display ke liye.

deleteClassBundle(bundleId)
  // Bundle disjoint prefixes hai (generator guarantee) → IDB entries +
  // CacheStorage keys + record entry delete. Cross-bundle koi shared file nahi.
```

**UI (Offline Library):** Web Settings/dashboard me section — har bundle card:
title, size/files, state badge.
States: `Not downloaded [Download]` → `Downloading… 42/118 files · 2.1 MB
[Cancel]` → `Downloaded ✓ v2026.12.21-3 [Delete]` → index newer ho to
`Update available (3 files) [Update]`.

## 5. Download Flow — Android App (B3)

- Engine **native `ClassBundleManager`** hai (owner decision 2026-12-21: data
  app ke andar save hoga, browser cache me nahi). Files `filesDir/class_bundles/
  <bundleId>/` me `notes_data/...` paths mirror karke store hote hain, har
  bundle ki `.hashes.json` record file ke saath. Portal JS `AndroidBridge.
  downloadClassBundle` se download start karta hai (progress/done JS
  callbacks `window.onNativeBundleProgress/Done` par); read path pehle
  bridge se app-data file padhta hai (`readClassBundleText`), phir
  CacheStorage → Worker → R2 → bundled assets. CacheStorage download
  sirf fallback hai jab native bridge absent ho (desktop test).
- Silent prefetch band nahi hoga, par library state ka source native
  record (`.hashes.json` in filesDir) hai; JS `abhyasos_class_bundles_v1`
  record usi se sync hota hai (library open par `classBundleRecordJson`).
  Prefetch-cache files bundle "installed" nahi maane jate — download flow
  har file raw-verify (SHA-256) karke filesDir me likhta hai, isliye app
  data cache-clear par bhi safe rehta hai.
- Android-native Settings ka maujuda "Notes & UI Bundle sync" button
  (OTA, `SettingsBackupAndUpdatesSection`) B4 par "Class Bundles" entry se
  replace hoga jo portal library screen kholega.
- **Storage decision RESOLVED (2026-12-21, owner):** native `ClassBundleManager`
  (filesDir per-class dirs) + bridge read implemented — quota decision ki
  zaroorat hi nahi padi kyunki owner ne seedha app-data storage chuna.

## 6. Update Flow

```
App start / Library open
  → fetch bundles/index.json (228 KB)
  → har installed bundle: index.files vs installed.hashes diff
  → badge: "Class 10 update available — 3 files, 0.4 MB"
  → [Update] → sirf changed files raw-fetch + verify + filesDir overwrite
  → record version/hash update
```

OTA-delta jaisa hi fayda, bina poore-bundle re-download aur bina signing CI ke.

## 7. Read Path (fetch order — contract isi order par)

1. Installed bundle / edge cache (IDB web; app-data files via bridge + CacheStorage portal), TTL fresh
2. Worker `/api/content/<key>` → R2 `/r2/<key>`
3. Bundled assets (APK / web `./notes_data/`) — migration period tak
4. Stale cache (koi bhi age) network-fail par

Bundle download step 1 ko guarantee banata hai: ek baar download = pakka
offline, TTL expiry ke baad bhi step 4 stale fallback hai.

## 8. Migration Steps (dual-run, har step revertible)

- **B1 — Foundation ✅ (2026-12-21):** `build-bundle-index.mjs` +
  `bundles/index.json` generated/committed + verified (disjoint, uncovered=0);
  `publish-r2 --full` wiring. OTA bilkul untouched.
- **B2 — Web engine + UI: CANCELLED (owner decision 2026-12-21).** Website par download UI
  nahi hoga — website seedha R2/Worker database se padhegi; cookies/cache persistence
  pehle se hai (IDB + CacheStorage, `fetchEdgeContentJson`).
- **B3 — Portal engine + UI ✅ (2026-12-21):** dashboard par Offline Library entry,
  catalog fetch, per-class download (SHA-256 verify, resume via installed record,
  app-data (filesDir) storage via native bridge, CacheStorage sirf fallback), update/delete states. Gates: portal
  build + boot/prefetch tests + sync/security PASS.
- **B4 — OTA switch-off ✅ (2026-12-21):** `OTA_SYNC_ENABLED=false` flag in
  `OtaBundleManager` — `checkAndSyncOtaBundle` instant UP_TO_DATE with
  Offline-Library message (app-start, manual, bridge sab band). Portal-OTA
  shadow band: `resolveExamPortalUrl` hamesha APK-bundled portal deta hai.
  Settings/popup texts updated. OTA **read-fallback intact** (`readTextFromOtaOrAssets`,
  `hasLocalNotesData`, `clearStaleOtaBundleOnApkUpgrade` unchanged) — existing
  OTA users ka downloaded data safe. Kotlin compile sirf Android CI par verify hoga.
  Rollback: flag `true` wapas.
- **B5a — Readers + publish trim ✅ (2026-12-21):** `readTextFromOtaOrAssets`
  ke teeno callers assets-only kar diye (`NotesRepository.readAsset`,
  `loadTopicTaxonomyJson`, `getUpdateRouterConfigJson` fallback); `publish-r2`
  manifests se `ota_manifest.json` hataya (app OTA band hai; web apna local
  `./ota_manifest.json` dist se padhta hai, R2 se nahi — generation abhi
  sync script me hai kyunki web + prefetch-estimate + CI stale-check use karte hain).
- **B5b — Code cleanup + seed-shrink ✅ (2026-12-21):** `OtaBundleManager`
  delete kar diya gaya — baaki saare call-sites migrate: initial-setup gate ab
  bundled `subjects_index.json` assets check hai, startup/popup OTA summary
  static Offline-Library text hai, Settings manual check slim hai, bridge
  `applyOtaUpdate` UP_TO_DATE payload deta hai, portal URL helper
  `examPortalAssetUrl` (hamesha bundled asset), version strings
  `AppPreferences.getOtaBundleVersion` se. `OtaBundleManagerSignatureTest`
  bhi delete; `AppLaunchSmokeTest` assets check par. Kotlin compile sirf
  Android CI par verify hoga. Manifest signing (sync script + CI check) bhi hata diya gaya hai (2026-12-21); generation abhi unsigned chalti hai dist parity ke liye. **APK seed-shrink ✅ (2026-12-21, owner-directed; device-test gate waived):** android assets + public/notes_data dono core-only (6 core + `model_papers/index.json` = 7 files, 1.3 MB; pehle 167 MB each). Sync ab core-set copy karta hai, publish/bundle-index source public hai (env override se restored full tree se publish/regen). Full content R2 live seed + git history me safe hai; rollback = git revert.

Rollback: is cleanup ke baad git revert hi rasta hai (flag ab raha nahi); seed-shrink ke baad bhi git revert.

## 9. Hard Dependencies

- **Phase 2 (Cloudflare routing) + Phase 3 (R2 seed) live hona zaroori hai**
  bundle download real users tak pahunchane se pehle. Aaj routing blocked hai
  (`/api/content/health` SPA HTML de raha hai) — isiliye B2+ ka live test tabhi.
- Tab tak bundled-assets fallback har jagah hai, isliye dual-run me koi risk nahi.

Gate (Phase 2/3 live hone par):
```bash
curl https://abhyasos.dpdns.org/api/content/bundles/index.json   # 200 JSON catalog
```

## 10. Risks & Mitigations

- **Browser storage eviction:** CacheStorage/IDB best-effort hai, OS saaf kar
  sakta hai. Library open par installed record cross-check (record ki kuch
  files cache me hain ya nahi) → missing ho to state
  `Needs re-download` badge, data-loss chupke se nahi.
- **Quota exceeded:** download flow quota error ko UI me dikhaye + partial
  record rakhe (resume). Badi bundles (NEET/JEE 78 MB) par pehle se
  size/Wi-Fi confirm dialog.
- **Concurrent downloads:** ek time par ek hi bundle download (lock).
- **First-run offline:** B5 tak APK bundled fallback hai; seed-shrink ke baad
  onboarding me pehli baar online par core+class bundle download prompt
  (core sirf 0.8 MB, assets me hi rahega seed ke roop me).
