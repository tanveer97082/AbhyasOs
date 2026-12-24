# AbhyasOS Content API — Cloudflare Worker

Ek hi Worker + ek hi R2 bucket sab roles (student / mentor / topper / admin) ko
serve karta hai. Alag-alag setup nahi chahiye — roles permission levels hain:

| Route | Kaun use karega | Auth |
|---|---|---|
| `GET /api/content/health` | App health check | Public |
| `GET /api/content/<key>` | Student app — notes JSON / OTA content | Public read |
| `GET /r2/<key>` | Student app — PDFs / ebooks (same bucket) | Public read |
| `PUT /api/content/publish?path=<key>` | Admin Console — R2 par naya content publish | **Admin only** (Firebase token + role check, fail-closed) |
| `POST /api/content/otp/whatsapp` | Student/Admin WhatsApp OTP delivery | Uses `META_WHATSAPP_TOKEN` + `META_WHATSAPP_PHONE_ID` Worker secrets |

### Required Worker Secrets (WhatsApp OTP)

Never store Meta tokens in Firestore or client code. Configure them via Wrangler secrets:

```bash
cd services/content-api
npx wrangler secret put META_WHATSAPP_TOKEN
npx wrangler secret put META_WHATSAPP_PHONE_ID
```

For local `wrangler dev`, copy `.dev.vars.example` to `.dev.vars` (gitignored) and fill in test values. `GET /api/content/health` reports `whatsappConfigured: true|false` without exposing secret values.

Path dono form me chalti hai: `biology/ch01.json` aur `notes_data/biology/ch01.json`
dono ka matlab R2 key `notes_data/biology/ch01.json` hai. `ebooks/…`, `ota/…`
literal rehte hain.

## Deploy steps (one-time, ~5 minute)

```bash
cd services/content-api

# 1) Cloudflare login (browser khulega)
npx wrangler login

# 2) R2 bucket banao (ek hi baar). R2 ke liye card/process enable ho sakta hai —
#    dashboard > R2 se bhi bana sakte ho, naam exact same rakho: abhyasos-content
npx wrangler r2 bucket create abhyasos-content

# 3) Worker deploy karo (wrangler.toml me domain routes pehle se set hain:
#    abhyasos.dpdns.org/api/content/* aur abhyasos.dpdns.org/r2/*)
npx wrangler deploy
```

Deploy ke baad verify karo (JSON aana chahiye, HTML nahi):

```bash
curl https://abhyasos.dpdns.org/api/content/health
# {"ok":true,"service":"abhyasos-content-api", ...}
```

> Note: Worker route lagte hi `/api/content/*` aur `/r2/*` paths Pages ki
> bajay Worker ko jayengi. Website (`/`, `/notes_data/…`) Pages par hi rahegi —
> koi conflict nahi.

## Content R2 me publish karna

Repo root se canonical publish script chalayein (per-file SHA-256 + `bundles/index.json` upload):

```bash
cd ../..   # repo root
PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" node scripts/publish-r2.mjs --full
node scripts/verify-content-index.mjs --live
```

Sirf ek subject ya file update karni ho to `--only <subject>` ya `--file <path>` use karein. Poora contract [../../README.md](../../README.md#61-architecture-contract--class-bundles) me hai.

## Admin publish ka auth flow

1. Admin app me Google se sign-in karta hai (verified email).
2. `publishContentToCloudflare()` Firebase ID token `Authorization: Bearer …`
   me bhejta hai.
3. Worker token verify karta hai (RS256, Google JWKS),
   phir dekhta hai: email `ADMIN_EMAILS` allowlist me hai **ya**
   Firestore `users/{uid}` me `role == "admin"` hai.
4. Dono me se koi pass nahi → `403`, bin token → `401`. Fail-closed hai:
   koi bhi check error ho toh publish block hota hai.

Naye admin ko dena ho toh do tareeke: (a) email upar wali list me
`wrangler.toml` / dashboard vars me jodo, ya (b) Admin Console se us user ka
role `admin` promote karo (Firestore rules pehle se allowed hai) — dusra
tareeka bina redeploy ke kaam karega kyunki Worker har publish par live
Firestore doc check karta hai.

## Local test

```bash
npx wrangler dev        # Miniflare me local R2 simulation ke saath
curl http://localhost:8787/api/content/health
```

## Roz ke commands

```bash
npx wrangler tail                       # live logs
npx wrangler deploy                     # code update ke baad
npx wrangler r2 object get abhyasos-content --key notes_data/subjects_index.json --file /tmp/out.json
```

## Kya change NAHI karna hai

- `FIREBASE_PROJECT_ID` / `ADMIN_EMAILS` vars public identifiers hain
  (firestore.rules aur masterFirebase.ts me pehle se public hain) — fir bhi
  koi service-account key / secret yahan mat daalo. Token verification ke
  liye koi secret chahiye hi nahi.
- Bucket ko public R2 (`r2.dev`) mat banao — content sirf isi Worker se
  serve hota hai, taaki publish endpoint par admin-guard laga rahe.
