# AbhyasOS Split Roadmap — One Repo, Three Deployables

Status: EXECUTING — Phases 0, 1, 2, 3 (seed), 6, 7, 8 done 2026-12-21; bundle B3 (app library) + B4 (OTA switch-off) done, B2 cancelled by owner decision.
Phase 2+3 LIVE verified 2026-12-21 (health JSON `{ok:true}`, homepage 200, 1186 files on R2 incl. live `bundles/index.json`);
Phase 4 items 1–2 verified live (R2-first order + fresh-without-redeploy probe, restored clean); TTL manual browser test pending; B4 (OTA switch-off) done 2026-12-21, bundle storage app-data (filesDir) via native bridge; B5a (OTA readers assets-only + publish manifests trim) done 2026-12-21, manager deleted + call-sites migrated + manifest signing removed (B5b done 2026-12-21), APK seed-shrink done 2026-12-21 (owner-directed; android+public core-only 1.3MB, full source = R2 + git history); Phase 7 (folder split) done 2026-12-21 (apps/packages/services; step 8 superseded by bundle design).
Created: 2026-12-21
Decision: Database, app aur website ko split karenge, lekin **ek hi repo** me rakhenge.
Alag repos nahi banenge — ek repo se teeno deploy honge aur same domain se link honge.

---

## 1. Current State (verified 2026-12-21)

| Hissa | Abhi kahan hai | Live status |
|---|---|---|
| Website (Vite SPA) | `src/` + `index.html` | ✅ Cloudflare Pages pe live: `https://abhyasos.dpdns.org/` |
| Android app | `android/` (Kotlin + WebView portal) | APK se bundled/offline chalta hai |
| Portal frontend | `src/portal/` → `android/.../assets/portal/` | Build script se generated tab aata hai |
| Content database (notes/PYQ/PDF) | `android/.../assets/notes_data/` | App ke andar bundled (1065 chapter JSON + banks) |
| Content API (Worker) | `cloudflare-worker/src/index.ts` (535 lines) | ⚠️ **Code ready hai, live routing fix baki hai** |
| User database | Firebase Firestore | ✅ Live (login, vault, leaderboard, progress) |

### Known blocker (Phase 2 me fix hoga)

Live pe `GET https://abhyasos.dpdns.org/api/content/health` JSON `{ok:true}`
ki jagah website ka HTML de raha hai. Iska matlab Pages ka SPA fallback
`/api/content/*` traffic ko bhi catch kar raha hai — Worker route effective nahi hai.
Website/App abhi isliye chal rahe hain kyunki bundled/local fallback pe gir jate hain.

### Doosra pehle se pending issue

`node scripts/sync-and-manifest.mjs --check` FAIL hai — `jee_official_feed.json`
update hua lekin `ota_manifest.json` re-sign nahi hua. Split se pehle ye fix hoga (Phase 0).

---

## 2. Target Architecture (End State)

Ek hi Cloudflare zone `abhyasos.dpdns.org`, ek hi repo, teeno deployables link:

```
                         ┌─────────────────────────────────────────┐
                         │  abhyasos.dpdns.org (Cloudflare Zone)   │
                         │                                         │
  Website ──────────────▶│  /                  → Pages (static)    │
  (browser)              │  /api/content/*     → Worker (API)      │
                         │  /r2/*              → R2 Bucket         │
                         └────────┬───────────────┬────────────────┘
                                  │               │
                    ┌─────────────▼──────┐  ┌─────▼──────────────┐
                    │ Worker: content-api│  │ R2: abhyasos-content│
                    │ - GET content      │  │ CONTENT DATABASE:   │
                    │ - PUT publish(admin)│  │ notes, short notes,│
                    │ - WhatsApp OTP     │  │ PYQ banks, papers, │
                    │ - token verify     │  │ PDFs/ebooks         │
                    └────────────────────┘  └────────────────────┘

  Android APK ───────────▶ same /api/content/* (online)
                           offline pe bundled notes_data (fallback)
  Website ───────────────▶ same Worker/R2 (online)
                           offline pe local /notes_data (fallback)

  Dono ──────────────────▶ Firestore (Google) = USER DATABASE only:
                           users, vault_state, leaderboard, test_history,
                           chapter_progress, bookmarks, focus_logs, roles
```

### Database split ka faisla (recorded decision)

- **Content database → Cloudflare R2** (notes, short notes, PYQs, revision banks, model papers, PDFs). JSON files object storage me perfect fit hain; koi SQL join/query nahi chahiye. R2 free tier 10 GB hai, poora content ~135 MB hai.
- **User database → Firestore hi rahega.** Firebase Auth, security rules, leaderboard, vault sab iske saath bandhe hain. D1 (Cloudflare SQLite) pe le jaana = poora auth + rules rewrite, is split ka part nahi hai.

### Linking contract (teeno is contract se link honge)

| Kaun | Kisko | URL |
|---|---|---|
| Website | Content API | `https://abhyasos.dpdns.org/api/content/<key>` |
| Website | PDFs | `https://abhyasos.dpdns.org/r2/<key>` |
| Android App | Content API | same `/api/content/<key>` (portalRuntime + notes browser) |
| Android App | PDFs | same `/r2/<key>` |
| Worker | R2 bucket | binding `CONTENT` → `abhyasos-content` |
| Admin publish | Worker | `PUT /api/content/publish?path=<key>` + Firebase ID token |
| Website/App | User data | Firestore (Firebase SDK) |
| Content update | App/Web | naya `ota_manifest.json` (signed) → dono fresh content fetch karein; bina naya APK |

---

## 3. Target Repo Structure (ek hi repo, folder split Phase 7 me)

```
AbhyasOs/
├── apps/
│   ├── web/                 # pehle: src/ + index.html + vite.config.ts + public/
│   ├── android/             # pehle: android/
│   └── portal/              # pehle: src/portal/ (Android WebView frontend)
├── packages/
│   ├── shared/              # pehle: src/utils/*Shared, src/data/, src/types/, src/charts/
│   └── content-client/      # pehle: cloudflareContentService.ts (Worker/R2 client, config)
├── services/
│   ├── content-api/         # pehle: cloudflare-worker/
│   └── firebase/            # pehle: firestore.rules, firebase.json, rules tests
├── content/
│   └── notes_data/          # CONTENT SOURCE OF TRUTH (1065 chapters + banks + papers)
├── scripts/                 # build/sync/generate/security scripts (rahenge)
├── docs/                    # saare docs (yeh roadmap bhi)
└── package.json             # repo root scripts (dev/build/verify yahin se)
```

Shuru me folders **nahi** hilen ge. Pehle deployables split honge (Phase 1–6),
folder rename sabse aakhri me (Phase 7) — kyunki build scripts me paths hardcoded hain
(`build-portal.mjs`, `sync-and-manifest.mjs`, Vite config, CI workflow).

---

## 4. Phases

Har phase ek chhota, revertible commit. Har phase ke end me gate PASS ho tabhi next phase.

Common gates (har phase ke baad):
```bash
node node_modules/typescript/bin/tsc --noEmit
node scripts/security-check.mjs
node scripts/sync-and-manifest.mjs --check
```

---

### Phase 0 — Baseline Freeze + Stale Manifest Fix
Time: ~1 ghanta | Priority: 🔴

- [ ] `git status` clean karo: `landing-page.html`, `src/main.ts.bak`, 3× `docs/HANDOFF-*.md` ka faisla; modified `build-apk.yml` alag commit
- [ ] `npm run sync:android` chala ke `ota_manifest.json` re-sign karo, commit karo
- [ ] `.github/workflows/jee-official-sync.yml` me feed-sync ke baad manifest re-sign step add karo (taaki aage build red na ho)

**Gate:** `git status` clean + `sync-and-manifest --check` PASS.
**Rollback:** sirf manifest commit revert.

### Phase 1 — Contracts + Single Config Source (code move nahi)
Time: 2–3 ghante | Priority: 🔴

- [x] Ek hi jagah config fix karo: Worker URL + R2 URL = `https://abhyasos.dpdns.org/api/content` aur `/r2`
  - Web: `src/services/cloudflareContentService.ts` (already defaults hai + Firestore `app_config/content_cdn` runtime override)
  - App: `portalRuntime.js` / `examPackUiShared.ts` ke hardcoded `workerBase` ko isi config se lo
- [x] `.env.example` me saare variables document karo (`VITE_CONTENT_API_URL`, `VITE_R2_PUBLIC_URL`, OTA keys, Android signing keys)
- [x] Ek `docs/ARCHITECTURE-CONTRACT.md` banao: endpoints table, key format (`biology/ch01.json` = `notes_data/biology/ch01.json`), cache TTL, offline fallback order

**Gate:** Teeno feets (web/app/worker) ek hi URL set use karein; koi hardcoded doosra domain na rahe.
**Rollback:** config commit revert.

### Phase 2 — Cloudflare Routing Fix (live site)
Time: 30–60 min (dashboard) | Priority: 🔴

- [x] Pages project pe `/api/content/*` aur `/r2/*` ko SPA fallback se bahar nikalo
- [x] Worker route confirm karo: `abhyasos.dpdns.org/api/content/*`, `abhyasos.dpdns.org/r2/*` (`wrangler.toml` me already hai — dashboard me effective hai ya nahi, verify karo)
- [ ] Secrets check: `META_WHATSAPP_TOKEN`, `META_WHATSAPP_PHONE_ID` Worker me set hain ya nahi (`wrangler secret list`, values kabhi repo me nahi)

**Gate (sabse important verification):**
```bash
curl https://abhyasos.dpdns.org/api/content/health
# expected: {"ok":true,"service":"abhyasos-content-api",...}  (HTML nahi)
curl -I https://abhyasos.dpdns.org/            # website abhi bhi chale
```
**Rollback:** dashboard pe route wapas pehle jaisa; website kabhi down nahi honi chahiye is phase me.

### Phase 3 — Content Database (R2) Seed + Publish Pipeline
Time: aadha din | Priority: 🟠

- [x] Source of truth decide: `android/.../assets/notes_data/` hi content source rahega Phase 7 tak
- [x] Ek hi mirror rakho: `cdn_content/` ya `cloudflare_r2_content/` me se ek source banao, doosri delete (abhi dono ~135 MB duplicate hain)
- [x] `scripts/publish-r2.mjs` banao: poore `notes_data/` ko R2 pe upload kare (idempotent overwrite, har file sha256 log ke saath; dobara chalane par sab files dubara PUT hote hain), `ota_manifest.json` + `update_router.json` + `bundles/index.json` bhi upload
- [x] Pehle sirf 1 subject test: `physics/ch01.json` upload karke browser/curl se verify, fir poora

**Gate:**
```bash
curl https://abhyasos.dpdns.org/api/content/notes_data/physics/ch01.json   # 200 JSON
curl https://abhyasos.dpdns.org/r2/ebooks/<ek-pdf> -I                       # 200, application/pdf
```
**Rollback:** R2 pe purani copy re-upload; publish script kabhi source files delete na kare.

### Phase 4 — Website Link (Pages → Worker/R2 first)
Time: 2–3 ghante | Priority: 🟠

- [x] `fetchEdgeContentJson` ka order confirm: Worker → R2 → local bundled (code already aisa hai — verify karo, badlo mat)
- [x] Ek chapter R2 pe change karke dekho: website bina redeploy fresh content dikhaye
- [ ] Purana cached IDB/CacheStorage purani copy to nahi de raha — TTL test karo

**Gate:** Internet ON = R2 se fresh; Internet OFF = bundled fallback. Dono manual test.
**Rollback:** local fallback pehle se hai; config me Worker URL hata ke wapas bundled-only.

### Phase 5 — Android App Link (APK → Worker/R2 + OTA)
Time: 2–3 ghante | Priority: 🟠

> **Decision update (2026-12-21):** Content OTA ki jagah **class-bundle download** aayega — poora design `docs/CLASS-BUNDLE-DESIGN.md` me hai (catalog: `bundles/index.json`, generator: `scripts/build-bundle-index.mjs`, migration steps B1–B5). Neeche wala OTA-based plan superseded hai. B4/B5 (OTA switch-off + delete, APK seed-shrink) Phase 2/3 live hone ke baad hi.

- [ ] **`notes_data` APK se mat hatao abhi** — offline-first feature tootega. Pehle update channel banao:
  app start pe Worker se naya `ota_manifest.json` check → signature verify (EC P-256, existing `OtaBundleManager`) → changed files download → local store
- [ ] Ek chapter R2 pe change karke test: bina naya APK, app me naya content dikhe
- [ ] Jab R2 stable ho jaye (1–2 hafte), tab decide: bundled notes kam karein ya rakhein (APK size vs offline experience tradeoff)

**Gate:** OTA test PASS + offline pe purana bundled content abhi bhi chale.
**Rollback:** OTA check disable = sirf bundled version, koi tod-phod nahi.

### Phase 6 — User Database Boundary (Firestore lock-in decision)
Time: sirf documentation, ~30 min | Priority: 🟢

- [ ] Document karo: Firestore = user DB only (users/vault/leaderboard/progress/roles). Content Firestore me kabhi nahi.
- [ ] `app_config/content_cdn` doc hi CDN config ka runtime source rahega (admin panel se changeable) — yehi web+app linking ka control point hai
- [ ] D1 migration **explicitly out of scope** likho, taaki future me koi dobara debate na kare

**Gate:** Ek page `docs/DATA-OWNERSHIP.md` — "kaunsi data kahan rehti hai" ek nazar me.

### Phase 7 — Folder Split (ek hi repo ke andar) — SABSE AAKHRI
Time: 1–2 din, chhote steps me | Priority: 🟢 (optional, risk zyada)

Ek saath sab move **mat** karo. Order:

DONE 2026-12-21 (commits 11fc0ad, c62d074, 9e6bd62 + CI fixes d5bcec5, 0726ec1; final CI run 50820569010 green):

1. [x] `cloudflare-worker/` → `services/content-api/` (sabse kam coupling, pehle)
2. [x] `firestore.rules` + `firebase.json` + rules tests → `services/firebase/` (scripts ke paths update)
3. [x] `src/utils/*Shared` + `src/data/` + `src/types/` → `packages/shared/` (web aur portal dono import karen — dono ke build configs update)
4. [x] `cloudflareContentService.ts` → `packages/content-client/`
5. [x] `src/portal/` → `apps/portal/`
6. [x] `src/` (baaki web) → `apps/web/` (vite config, index.html, public/ saath)
7. [x] `android/` → `apps/android/` (CI workflow paths sabse aakhri me)
8. [x] ~~`content/notes_data/`~~ SUPERSEDED: content source of truth ab R2 (live seed) + git history hai; android assets APK ke liye core-only zaroori hain, isliye alag content/ tree nahi banaya (bundle design dekho).

Aliases `@shared` / `@content-client` / `@web` (tsconfig paths + vite/vite-portal resolve.alias) se cross-package imports clean hain.

**Har step ka gate:** poori build (`npm run build`) + `sync-and-manifest --check` + ek debug APK boot test. Ek step fail = wahi step revert, aage mat badho.
**Rollback:** har step alag commit, `git revert` se wapas.

### Phase 8 — Cleanup + Release Rehearsal
Time: 2–3 ghante | Priority: 🟢

- [ ] Doosri R2 mirror delete, `dist/`/`public/` duplication ke baare me note (`docs/REPO-STRUCTURE.md`: source-of-truth vs generated folders)
- [ ] CI teeno deployables ek repo se: Pages deploy (web) + `/api/content` publish (content) + signed APK + GitHub Release — `.github/workflows/build-apk.yml` me steps alag-alag hon, ek fail ho to baaki rukein nahi
- [ ] Health checks: `/api/content/health`, website 200, APK install smoke (dashboard → chapter → CBT → print)
- [ ] `docs/RELEASE-CHECKLIST.md` update: split ke baad ke 3 deploy steps likho

**Gate:** Ek poori release bina surprise ke: website live, content live, APK live — teeno ek hi commit se.

---

## 5. Summary Table

| Phase | Kaam | Time | Priority |
|---|---|---|---|
| 0 | Baseline + stale OTA manifest fix | ~1 ghanta | 🔴 |
| 1 | Contracts + single config source | 2–3 ghante | 🔴 |
| 2 | Cloudflare routing fix (live) | 30–60 min | 🔴 |
| 3 | R2 seed + publish pipeline | Aadha din | 🟠 |
| 4 | Website link (R2-first) | 2–3 ghante | 🟠 |
| 5 | App link (R2 + OTA, bundled fallback) | 2–3 ghante | 🟠 |
| 6 | User DB boundary (Firestore lock) | 30 min docs | 🟢 |
| 7 | Folder split (apps/packages/services) | 1–2 din, step-by-step | 🟢 |
| 8 | Cleanup + release rehearsal | 2–3 ghante | 🟢 |

**Total:** pehle 5 phases = focused 2 din me split live. Phase 7 (folder rename) pure cosmetic hai — productivity pe zero asar, risk sabse zyada. Ise aaram se baad me karo, ya mat karo.

## 6. Non-Goals (is split me nahi hoga)

- Alag repos (GitHub pe 3 repos) — nahi. Ek repo hi rahega.
- User data Firestore → D1 migration — nahi (Phase 6 me lock).
- APK se bundled `notes_data` hatana — Phase 5 ke stable test ke baad hi decide hoga.
- `main.ts` god-file split — alag track hai (dekho improvement phases 4A–E); split ke saath mix mat karo, warna parity tootegi.

## 7. Risks Pointer

- Pages SPA fallback `/api/content/*` ko kha raha hai → Phase 2 gate isiliye hai.
- OTA manifest stale ho gaya to `npm run build` red → Phase 0 me workflow fix.
- Folder move Phase 7 me paths tootenge → har step alag commit + full build gate.
- R2 public read hai — notes/PDF content sabko milega (student-safe by design). Admin publish pe Firebase token + role check hai (Worker code me fail-closed). User data R2 pe kabhi nahi.
