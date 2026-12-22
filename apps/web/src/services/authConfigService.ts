// Remote hybrid-auth configuration (Firestore `app_config/auth_settings`).
//
// Synced in real time to every device via onSnapshot. Defaults run 100% on
// Email + Google auth with zero SIM; the Admin turns WhatsApp OTP on from
// the Owner/Admin Console Auth & OTP Gateway panel and every student app
// reveals the WhatsApp card instantly — no app update needed.
//
// Offline first-launch: the last known settings are cached in localStorage
// and replayed synchronously before any network call, so a zero-connectivity
// first launch boots with the correct flags instead of hanging on Firestore
// timeouts. Secret handling: the Meta access token is NEVER stored in this
// document. With `whatsappProvider: 'webhook'` the app POSTs {phone, code}
// to the admin's Cloud Function / Apps Script endpoint, which holds the
// token server-side. With `meta_cloud_api` the token comes from the separate
// admin-only `system_config/whatsapp_cloud` document (otpService).

import type { Unsubscribe } from 'firebase/firestore';
import {
  masterAuth,
  masterDb,
  ensureFirebaseDb,
  subscribeSignedInMasterDb,
  verifyMasterAdminAuth,
  type MasterUserProfile,
} from './masterFirebase';

export type WhatsAppProvider = 'meta_cloud_api' | 'webhook';

export interface AuthSettings {
  emailAuthEnabled: boolean;
  googleAuthEnabled: boolean;
  whatsappOtpEnabled: boolean;
  whatsappProvider: WhatsAppProvider;
  whatsappPhoneNumberId: string;
  whatsappTemplateName: string;
  whatsappWebhookUrl: string;
}

export const DEFAULT_AUTH_SETTINGS: AuthSettings = {
  emailAuthEnabled: true,
  googleAuthEnabled: true,
  whatsappOtpEnabled: false,
  whatsappProvider: 'meta_cloud_api',
  whatsappPhoneNumberId: '',
  whatsappTemplateName: 'abhyasos_otp_verify',
  whatsappWebhookUrl: '',
};

const AUTH_SETTINGS_CACHE_KEY = 'abhyasos.authSettingsCache.v1';

function normalizeAuthSettings(data: Record<string, unknown> | null): AuthSettings {
  if (!data) return { ...DEFAULT_AUTH_SETTINGS };
  return {
    emailAuthEnabled: data.emailAuthEnabled !== false,
    googleAuthEnabled: data.googleAuthEnabled !== false,
    whatsappOtpEnabled: Boolean(data.whatsappOtpEnabled),
    whatsappProvider:
      data.whatsappProvider === 'webhook' ? 'webhook' : 'meta_cloud_api',
    whatsappPhoneNumberId: String(data.whatsappPhoneNumberId || ''),
    whatsappTemplateName: String(
      data.whatsappTemplateName || DEFAULT_AUTH_SETTINGS.whatsappTemplateName
    ),
    whatsappWebhookUrl: String(data.whatsappWebhookUrl || ''),
  };
}

function readCachedAuthSettings(): AuthSettings | null {
  try {
    const raw = localStorage.getItem(AUTH_SETTINGS_CACHE_KEY);
    if (!raw) return null;
    return normalizeAuthSettings(JSON.parse(raw) as Record<string, unknown>);
  } catch {
    return null;
  }
}

function writeCachedAuthSettings(settings: AuthSettings): void {
  try {
    localStorage.setItem(AUTH_SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // storage unavailable — in-memory defaults still apply for this session
  }
}

/**
 * One-time load. Returns the localStorage cache immediately when signed out
 * or offline (first launch), otherwise fresh Firestore values (which refresh
 * the cache). Never downloads the Firestore SDK for a signed-out session.
 */
export async function loadAuthSettings(): Promise<AuthSettings> {
  const cached = readCachedAuthSettings();
  if (!masterAuth?.currentUser || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return cached ?? { ...DEFAULT_AUTH_SETTINGS };
  }
  try {
    if (!(await ensureFirebaseDb()) || !masterDb) {
      return cached ?? { ...DEFAULT_AUTH_SETTINGS };
    }
    const { doc, getDoc } = await import('firebase/firestore');
    const snap = await getDoc(doc(masterDb, 'app_config', 'auth_settings'));
    const fresh = normalizeAuthSettings(
      snap.exists() ? (snap.data() as Record<string, unknown>) : null
    );
    writeCachedAuthSettings(fresh);
    return fresh;
  } catch {
    return cached ?? { ...DEFAULT_AUTH_SETTINGS };
  }
}

/**
 * Realtime listener: replays the cached settings synchronously first (so
 * offline launches never hang), then fires again on every Admin change.
 * Only opens a live Watch stream once authenticated and online.
 * Returns the unsubscribe function.
 */
export function listenAuthSettings(
  callback: (_settings: AuthSettings) => void
): Unsubscribe {
  const cached = readCachedAuthSettings();
  callback(cached ?? { ...DEFAULT_AUTH_SETTINGS });
  // Attach the snapshot listener only for a signed-in session so guest /
  // signed-out boots never download the Firestore SDK.
  return subscribeSignedInMasterDb(async (db) => {
    const { doc, onSnapshot } = await import('firebase/firestore');
    return onSnapshot(
      doc(db, 'app_config', 'auth_settings'),
      (snap) => {
        const fresh = normalizeAuthSettings(
          snap.exists() ? (snap.data() as Record<string, unknown>) : null
        );
        writeCachedAuthSettings(fresh);
        callback(fresh);
      },
      () => {
        callback(readCachedAuthSettings() ?? { ...DEFAULT_AUTH_SETTINGS });
      }
    );
  });
}

/** Save hybrid-auth settings (admin-only; mirrored by Firestore rules). */
export async function saveAuthSettings(
  caller: MasterUserProfile | null,
  settings: AuthSettings
): Promise<void> {
  const verified = await verifyMasterAdminAuth(caller);
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(
    doc(masterDb, 'app_config', 'auth_settings'),
    {
      ...settings,
      updatedBy: verified.uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  writeCachedAuthSettings(settings);
}

function digitsOnly(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

/**
 * Deliver a WhatsApp OTP through the configured gateway.
 * - `webhook`: POST {phone, code, templateName} to the admin endpoint that
 *   holds the Meta token server-side (secret never ships in the APK).
 * - `meta_cloud_api`: handled by the caller via system_config credentials
 *   (otpService + otpVerificationService), so this returns a clear reason.
 */
export async function deliverWhatsAppOtpViaGateway(
  settings: AuthSettings,
  phone: string,
  codeOrToken: string
): Promise<{ ok: boolean; reason?: string }> {
  if (!settings.whatsappOtpEnabled) {
    return { ok: false, reason: 'WhatsApp OTP is disabled by admin (fallback active).' };
  }
  if (settings.whatsappProvider === 'webhook') {
    if (!settings.whatsappWebhookUrl) {
      return { ok: false, reason: 'Webhook URL not configured (fallback active).' };
    }
    try {
      const res = await fetch(settings.whatsappWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: digitsOnly(phone),
          code: codeOrToken,
          templateName: settings.whatsappTemplateName,
        }),
      });
      return res.ok
        ? { ok: true }
        : { ok: false, reason: `WhatsApp webhook HTTP ${res.status} (fallback active).` };
    } catch {
      return { ok: false, reason: 'WhatsApp webhook network error (fallback active).' };
    }
  }
  return {
    ok: false,
    reason: 'meta_cloud_api provider — Cloud & OTP config token path use hoga (fallback active).',
  };
}
