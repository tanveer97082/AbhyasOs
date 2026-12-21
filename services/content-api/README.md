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
cd cloudflare-worker
npx wrangler secret put META_WHATSAPP_TOKEN
npx wrangler secret put META_WHATSAPP_PHONE_ID
```

For local `wrangler dev`, copy `.dev.vars.example` to `.dev.vars` (gitignored) and fill in test values. `GET /api/content/health` reports `whatsappConfigured: true|false` without exposing secret values.

Path dono form me chalti hai: `biology/ch01.json` aur `notes_data/biology/ch01.json`
dono ka matlab R2 key `notes_data/biology/ch01.json` hai. `ebooks/…`, `ota/…`
literal rehte hain.

## Deploy steps (one-time, ~5 minute)

```bash
cd cloudflare-worker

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

## Existing content R2 me daalna (bulk upload, one-time)

Repo ke `cloudflare_r2_content/` folder me pehle se staging files hain
(keys `notes_data/…` form me hain, jo Worker EXPECT karta hai):

```bash
cd ..   # repo root

find cloudflare_r2_content -type f | while read -r f; do
  key="${f#cloudflare_r2_content/}"
  case "$key" in
    *.pdf)  ct="application/pdf" ;;
    *.png)  ct="image/png" ;;
    *.jpg|*.jpeg) ct="image/jpeg" ;;
    *.webp) ct="image/webp" ;;
    *.txt)  ct="text/plain; charset=utf-8" ;;
    *)      ct="application/json; charset=utf-8" ;;
  esac
  npx wrangler r2 object put abhyasos-content --file "$f" --key "$key" --content-type "$ct"
done
```

Files zyada hon toh yeh dheere chalega; tab `rclone` ko R2 S3-endpoint se
jodkar sync karna faster rahega. Roz ke naye content ke liye yeh zaruri nahi —
Admin Console ka **Publish to Cloudflare R2** button wahi kaam karta hai.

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
