# Cloudflare Routing Checklist — Phase 2 (Owner action, ~10 min)

Status: DONE 2026-12-21 — R2 enable (dashboard) + bucket/Worker deploy (API) + 4 routes (dashboard). Verified: `/api/content/health` → JSON `{ok:true}`, homepage 200. META WhatsApp secrets abhi pending (optional).

Problem (verified 2026-12-21): `GET https://abhyasos.dpdns.org/api/content/health`
JSON ki jagah website ka HTML de raha hai. Pages ka SPA fallback
`/api/content/*` traffic ko bhi catch kar raha hai, isliye Worker route
effective nahi hai. Worker abhi deploy hi nahi hai (`workers.dev` pe kuch nahi).

Wrangler CLI is Android/Termux environment pe nahi chal sakta
(workerd unsupported), isliye ye steps Cloudflare dashboard se karne hain.
Website kabhi down nahi hoga — sirf `/api/content/*` aur `/r2/*` paths
Worker ko jayenge, baaki sab Pages pe hi rahega.

## Steps

### 1. R2 bucket banao (ek baar)
- Cloudflare Dashboard → R2 → **Create bucket** → naam exactly `abhyasos-content`

### 2. Worker deploy karo
- Workers & Pages → **Create** → **Upload your code** (ya laptop se `npx wrangler deploy` in `cloudflare-worker/`)
- `cloudflare-worker/src/index.ts` upload karo
- Settings → Variables → R2 Bucket Bindings: variable name `CONTENT`, bucket `abhyasos-content`
- Settings → Variables (vars already `wrangler.toml` me hain — dashboard pe bhi confirm):
  `FIREBASE_PROJECT_ID`, `ADMIN_EMAILS`, `MAX_PUBLISH_BYTES`

### 3. Worker secrets set karo (kabhi repo me nahi)
- Worker → Settings → Variables → Secrets:
  - `META_WHATSAPP_TOKEN` = Meta WhatsApp permanent token
  - `META_WHATSAPP_PHONE_ID` = WhatsApp phone number ID
- (Ye optional hai — bina inke OTP 503 dega, baaki API chalegi)

### 4. Custom domain routes jodo (asli fix)
- Worker → Settings → Domains & Routes → **Add route**:
  - `abhyasos.dpdns.org/api/content/*`
  - `abhyasos.dpdns.org/r2/*`
- Zone `abhyasos.dpdns.org` pe ye dono routes Pages se pehle match hone chahiye

### 5. Pages SPA fallback check karo
- Pages project `abhyasos` → Settings → **SPA fallback / Single Page Application** mode
  ON rahe to `/api/content/*` bhi index.html dega — Worker route uske
  pehle trigger hona chahiye (route priority check karo, upar wala step 4 yahi karta hai)

## Verification (sab DONE hone ke baad)

```bash
# 1. Health = JSON (HTML nahi)
curl https://abhyasos.dpdns.org/api/content/health
# expected: {"ok":true,"service":"abhyasos-content-api",...}

# 2. Website abhi bhi live
curl -I https://abhyasos.dpdns.org/

# 3. R2 content (Phase 3 publish ke baad)
curl -I https://abhyasos.dpdns.org/api/content/notes_data/physics/ch01.json
curl -I https://abhyasos.dpdns.org/r2/ebooks/<ek-pdf>
```

## Agar kuch galat ho jaye (rollback)

- Worker routes delete kar do → traffic wapas Pages pe.
  Website/App bundled fallback se chalti rahegi, kuch tootega nahi.
- Publish galat ho gaya to `publish-r2.mjs` dobara chala do (idempotent overwrite).
