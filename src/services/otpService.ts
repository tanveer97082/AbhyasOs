// Cloud-managed WhatsApp OTP config (Firestore `system_config/whatsapp_cloud`).
//
// The Admin Panel -> Cloud & OTP Config tab writes this document (admin-only
// write in firestore.rules). Student devices read it at OTP-send time and
// hand it to `deliverViaWhatsAppCloudApi` in otpVerificationService; when it
// is missing/disabled, the zero-cost wa.me deep-link + email OTP fallbacks
// stay active, so moving to a dedicated cloud/eSIM number later needs zero
// code changes — only this document.
//
// Honest caveat: the access token lives in that document and is readable by
// signed-in users (needed for this client-side sending flow). For a future
// hardening step, move sending into a Cloud Function behind the same
// interface and make the token server-only.

import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { masterDb, type MasterUserProfile } from './masterFirebase';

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

/** Load the cloud WhatsApp config; null when Firestore is unavailable. */
export async function loadWhatsAppCloudConfig(): Promise<WhatsAppCloudConfig | null> {
  if (!masterDb) return null;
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

/** Save the cloud WhatsApp config (admin-only, mirrored by Firestore rules). */
export async function saveWhatsAppCloudConfig(
  caller: MasterUserProfile | null,
  config: WhatsAppCloudConfig
): Promise<void> {
  if (!caller || caller.role !== 'admin') {
    throw new Error('WhatsApp Cloud config can only be changed by an admin.');
  }
  await setDoc(
    cloudDocRef(),
    {
      ...config,
      updatedBy: caller.uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
