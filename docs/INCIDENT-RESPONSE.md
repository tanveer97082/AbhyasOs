# AbhyasOS Security & Breach Incident Response Plan (72-Hour SOP)

**Owner / Security Contact:** `admin.abhyasos@gmail.com`  
**Scope:** AbhyasOS Web (`src/`), Android App (`com.abhyasos.prep`), Firebase Auth/Firestore, and Cloudflare Worker/R2 edge (`cloudflare-worker/`).

---

## 1. Detection Sources
Monitor and triage signals from:
- **`crash_reports` collection** (Firestore Admin → Crash Reports): sudden spikes in JS/native exceptions, unexpected auth errors, or WebView bridge anomalies.
- **Firebase Console & Rules Alerts:** Firestore quota spikes, unusual `permission-denied` bursts, or anomalous `users/{uid}` / `admin_audit` / `data_deletion_requests` activity.
- **Cloudflare Worker Logs & GitHub Security Alerts:** unexpected 4xx/5xx surges on `/api/content/*` or `/api/content/otp/whatsapp`, Dependabot/secret-scanning alerts, or unauthorized release/tag activity.

## 2. Immediate Containment Steps
1. **Revoke & Rotate Compromised Credentials:**
   - Rotate Firebase API/service credentials if leaked, or revoke compromised refresh tokens via Firebase Auth Admin.
   - Rotate Cloudflare Worker secrets (`wrangler secret put META_WHATSAPP_TOKEN`, `META_WHATSAPP_PHONE_ID`) if exposed.
   - **OTA Signing Key Rotation:** If `OTA_MANIFEST_PRIVATE_KEY` is lost or compromised, generate a new EC P-256 keypair, embed the new SPKI public key in `OtaBundleManager.OTA_MANIFEST_PUBLIC_KEY_B64`, update GitHub Actions secrets (`OTA_MANIFEST_PRIVATE_KEY`, `OTA_MANIFEST_PUBLIC_KEY`), re-sign `ota_manifest.json` via `scripts/sync-and-manifest.mjs`, and ship an APK update before serving manifests signed with the new key (see [README.md](../README.md#ota-manifest-signing--key-rotation)).
2. **Disable Affected Surfaces Safely:**
   - Use `app_config/feature_controls` or `app_config/auth_settings` to disable impacted features or auth channels immediately without waiting for an app store/APK rollout.
   - If an OTA bundle is suspect, bump/rollback `ota_manifest.json` and purge Cloudflare edge cache.
3. **Preserve Evidence:**
   - Snapshot relevant `admin_audit`, `crash_reports`, `data_deletion_requests`, Cloudflare Worker logs, and GitHub Actions run logs **before** deleting or mutating state.

## 3. Notification Duties & 72-Hour Timeline
- **T + 0 to 24 hours (Internal Triage & Containment):** Confirm scope (which users/fields were exposed), execute containment above, and log initial findings.
- **T <= 72 hours of awareness (External Notification):**
  - **Data Protection Board of India (DPDP Act) & Affected Users:** Notify affected users (or parents/guardians for minor accounts) and the Data Protection Board within **72 hours** of becoming aware of a personal data breach, describing what occurred, likely impact, and protective steps taken.
  - **CERT-In Directions:** For reportable cyber security incidents (e.g., unauthorized system access, data breach, malicious code/OTA compromise), report to CERT-In within the mandated statutory window (6 hours for qualifying infrastructure incidents; coordinate with `admin.abhyasos@gmail.com`).

## 4. Post-Incident Review Template
```markdown
## Post-Incident Review — [INCIDENT-ID / YYYY-MM-DD]
- **Detected at:** YYYY-MM-DD HH:MM UTC (Source: ...)
- **Contained at:** YYYY-MM-DD HH:MM UTC
- **Notified at:** YYYY-MM-DD HH:MM UTC (Users / DPB / CERT-In as applicable)
- **Root Cause:** ...
- **Affected Data / Users:** ...
- **Containment & Remediation Actions:** ...
- **Preventive Controls Added (rules, tests, CI checks):** ...
```
