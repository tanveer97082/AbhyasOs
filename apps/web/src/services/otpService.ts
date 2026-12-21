// Admin-managed WhatsApp OTP config (Firestore `system_config/whatsapp_cloud`).
//
// `system_config/*` is strictly admin-only in `firestore.rules`, so student
// devices cannot read this document directly (they use the zero-cost wa.me
// deep-link + email OTP fallbacks unless a server/Cloud Function endpoint is
// wired). Admins can view and update this config in the Admin Panel.

import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { masterAuth, masterDb, verifyMasterAdminAuth, type MasterUserProfile } from './masterFirebase';
import { CDN_CONFIG_STORAGE_KEY, DEFAULT_WORKER_API_URL } from '@content-client/cloudflareContentService';

export interface WhatsAppCloudConfig {
  enabled: boolean;
  phoneNumberId: string;
  whatsappBusinessAccountId: string;
  accessToken: string;
  templateName: string;
  languageCode: string;
}

const DEFAULT_CONFIG: WhatsAppCloudConfig = {
  enabled: false,
  phoneNumberId: '',
  whatsappBusinessAccountId: '',
  accessToken: '',
  templateName: 'abhyasos_otp',
  languageCode: 'en_US',
};

function cloudDocRef() {
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  return doc(masterDb, 'system_config', 'whatsapp_cloud');
}

/** Load the admin-only cloud WhatsApp config; null when unavailable or non-admin. */
export async function loadWhatsAppCloudConfig(): Promise<WhatsAppCloudConfig | null> {
  if (!masterDb || !masterAuth?.currentUser) return null;
  try {
    const snap = await getDoc(cloudDocRef());
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<WhatsAppCloudConfig>;
    return {
      enabled: Boolean(data.enabled),
      phoneNumberId: String(data.phoneNumberId || ''),
      whatsappBusinessAccountId: String(data.whatsappBusinessAccountId || ''),
      accessToken: String(data.accessToken || ''),
      templateName: String(data.templateName || DEFAULT_CONFIG.templateName),
      languageCode: String(data.languageCode || DEFAULT_CONFIG.languageCode),
    };
  } catch {
    return null;
  }
}

// Derived from the single CDN config source (see cloudflareContentService):
// respects VITE_CONTENT_API_URL at build time; runtime Firestore override is
// applied in getWhatsAppOtpWorkerEndpoint() below.
export const DEFAULT_WHATSAPP_OTP_WORKER_ENDPOINT = `${DEFAULT_WORKER_API_URL}/otp/whatsapp`;

/** Worker base URL derived from the single CDN config (see cloudflareContentService). */
export function getWhatsAppOtpWorkerEndpoint(): string {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(CDN_CONFIG_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as { workerApiUrl?: string };
      const base = String(parsed.workerApiUrl || '').trim().replace(/\/+$/, '');
      if (/^https:\/\//i.test(base)) return `${base}/otp/whatsapp`;
    }
  } catch {
    // fall through to default
  }
  return DEFAULT_WHATSAPP_OTP_WORKER_ENDPOINT;
}

/**
 * Send a WhatsApp OTP via the Cloudflare Worker endpoint (`META_WHATSAPP_TOKEN`
 * lives only as a Worker secret via `wrangler secret put META_WHATSAPP_TOKEN`,
 * never in Firestore or client code). Falls back to `wa.me` when unconfigured.
 */
export async function sendWhatsAppOtpViaWorker(
  phone: string,
  codeOrToken: string,
  opts?: { endpoint?: string; phoneNumberId?: string; templateName?: string; languageCode?: string }
): Promise<{ ok: boolean; reason?: string }> {
  const endpoint = (opts?.endpoint || getWhatsAppOtpWorkerEndpoint()).trim();
  if (!endpoint.startsWith('https://')) {
    return { ok: false, reason: 'WhatsApp Worker endpoint must use HTTPS (wa.me fallback active).' };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        phone,
        code: codeOrToken,
        phoneNumberId: opts?.phoneNumberId || '',
        templateName: opts?.templateName || 'abhyasos_otp',
        languageCode: opts?.languageCode || 'en_US',
      }),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    return { ok: false, reason: data?.error || `Worker HTTP ${res.status}` };
  } catch {
    return { ok: false, reason: 'WhatsApp Worker unreachable (wa.me fallback active).' };
  } finally {
    clearTimeout(timer);
  }
}

/** Save the cloud WhatsApp config (admin-only, mirrored by Firestore rules). */
export async function saveWhatsAppCloudConfig(
  caller: MasterUserProfile | null,
  config: WhatsAppCloudConfig
): Promise<void> {
  const verified = await verifyMasterAdminAuth(caller);
  await setDoc(
    cloudDocRef(),
    {
      ...config,
      updatedBy: verified.uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
