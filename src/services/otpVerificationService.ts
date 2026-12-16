// Dual-channel phone OTP verification (WhatsApp primary, SMS/email fallback).
//
// Honest architecture: there is no server-side OTP endpoint in this offline
// app, so the 6-digit code is generated on-device, stored only as a SHA-256
// hash with an expiry + attempt cap in localStorage, and delivered through
// the channel the user picks:
//  - WhatsApp: instant wa.me deep-link prefilled with the code (works with
//    any WhatsApp account; a WhatsApp Business Cloud API sender can replace
//    `deliverViaWhatsApp` later behind the same interface).
//  - SMS / Email: the same code via an `sms:` composer link, or copied for
//    pasting into email — the fallback when WhatsApp is unavailable.
// Verification is instant and local: hash compare, 10-minute expiry,
// max 5 attempts, then the pending code is burned.

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LENGTH = 6;

const PENDING_KEY = 'abhyasos.pendingOtp.v1';
const VERIFIED_PHONE_KEY = 'abhyasos.verifiedPhone.v1';

interface PendingOtp {
  /** Normalized identifier the code was issued for (phone digits or email). */
  phone: string;
  channel?: 'whatsapp' | 'sms' | 'email';
  codeHash: string;
  expiresAtMs: number;
  attemptsLeft: number;
}

export type OtpIssueResult =
  | { ok: true; channel: 'whatsapp'; code: string; expiresAtMs: number; deepLink: string }
  | { ok: false; reason: string };

export type OtpVerifyResult =
  | { ok: true; phone: string }
  | { ok: false; reason: 'no_pending' | 'expired' | 'wrong_code' | 'too_many_attempts'; attemptsLeft?: number };

function randomOtpCode(): string {
  const bytes = new Uint8Array(OTP_LENGTH);
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => String(b % 10)).join('');
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoObj && typeof cryptoObj.subtle?.digest === 'function') {
    const digest = await cryptoObj.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback (non-secure contexts): simple FNV-style hex — still never stores
  // the raw code, and expiry/attempt caps apply unchanged.
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv:${hash.toString(16)}`;
}

export function normalizePhoneDigits(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function normalizeEmailAddress(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function isValidOtpEmail(email: string): boolean {
  return /^\S+@\S+\.\S+$/.test(normalizeEmailAddress(email));
}

export function isValidOtpPhone(phone: string): boolean {
  const digits = normalizePhoneDigits(phone);
  return digits.length >= 11 && digits.length <= 15;
}

function pendingKeyForSlot(slot: 'phone' | 'email'): string {
  return `${PENDING_KEY}.${slot}`;
}

function readPending(slot: 'phone' | 'email' = 'phone'): PendingOtp | null {
  try {
    const raw = localStorage.getItem(pendingKeyForSlot(slot)) || localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingOtp;
    if (!parsed || typeof parsed.codeHash !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePending(pending: PendingOtp | null, slot: 'phone' | 'email' = 'phone'): void {
  try {
    if (pending) localStorage.setItem(pendingKeyForSlot(slot), JSON.stringify(pending));
    else localStorage.removeItem(pendingKeyForSlot(slot));
  } catch {
    // storage unavailable — verification state simply does not persist
  }
}

/** WhatsApp deep-link carrying the code text (primary channel). */
export function buildWhatsAppOtpLink(phone: string, code: string): string {
  const digits = normalizePhoneDigits(phone);
  const text = encodeURIComponent(
    `Your AbhyasOS verification code is: ${code}. Valid for 10 minutes. Do not share it.`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

/** SMS composer deep-link carrying the same code (fallback channel). */
export function buildSmsOtpLink(phone: string, code: string): string {
  const digits = normalizePhoneDigits(phone);
  const body = encodeURIComponent(
    `Your AbhyasOS verification code is: ${code}. Valid for 10 minutes.`
  );
  return `sms:${digits}?&body=${body}`;
}

/**
 * Generate a fresh 6-digit OTP for `phone`, persist only its hash, and return
 * the code + WhatsApp deep-link for instant delivery.
 */
export async function issueWhatsAppOtp(phone: string): Promise<OtpIssueResult> {
  const trimmed = String(phone || '').trim();
  if (!isValidOtpPhone(trimmed)) {
    return { ok: false, reason: 'Enter a valid mobile number (10 digits).' };
  }
  const normalized = normalizePhoneDigits(trimmed);
  const code = randomOtpCode();
  const expiresAtMs = Date.now() + OTP_TTL_MS;
  writePending(
    {
      phone: normalized,
      channel: 'whatsapp',
      codeHash: await sha256Hex(`${normalized}:${code}`),
      expiresAtMs,
      attemptsLeft: OTP_MAX_ATTEMPTS,
    },
    'phone',
  );
  return {
    ok: true,
    channel: 'whatsapp',
    code,
    expiresAtMs,
    deepLink: buildWhatsAppOtpLink(normalized, code),
  };
}

/** Issue the identical code through the SMS/email fallback instead. */
export async function issueSmsEmailOtp(
  phone: string
): Promise<OtpIssueResult & { smsLink: string }> {
  const issued = await issueWhatsAppOtp(phone);
  if (!issued.ok) return { ...issued, smsLink: '' };
  return { ...issued, smsLink: buildSmsOtpLink(phone, issued.code) };
}

/** Instant local verification: hash compare + expiry + attempt cap. */
export async function verifyOtpForIdentifier(
  identifier: string,
  code: string
): Promise<OtpVerifyResult> {
  const slot: 'phone' | 'email' = identifier.includes('@') ? 'email' : 'phone';
  const pending = readPending(slot);
  if (!pending) return { ok: false, reason: 'no_pending' };
  if (Date.now() > pending.expiresAtMs) {
    writePending(null, slot);
    return { ok: false, reason: 'expired' };
  }
  const normalized = identifier;
  if (normalized !== pending.phone) {
    return { ok: false, reason: 'no_pending' };
  }
  const candidate = await sha256Hex(`${normalized}:${String(code || '').trim()}`);
  if (candidate !== pending.codeHash) {
    const attemptsLeft = pending.attemptsLeft - 1;
    if (attemptsLeft <= 0) {
      writePending(null, slot);
      return { ok: false, reason: 'too_many_attempts', attemptsLeft: 0 };
    }
    writePending({ ...pending, attemptsLeft }, slot);
    return { ok: false, reason: 'wrong_code', attemptsLeft };
  }
  writePending(null, slot);
  try {
    localStorage.setItem(VERIFIED_PHONE_KEY, pending.phone);
  } catch {
    // ignore
  }
  return { ok: true, phone: pending.phone };
}

/** Phone wrapper around the generic identifier verifier (back-compat). */
export async function verifyOtp(phone: string, code: string): Promise<OtpVerifyResult> {
  return verifyOtpForIdentifier(normalizePhoneDigits(phone), code);
}

/** Email wrapper around the generic identifier verifier. */
export async function verifyEmailOtp(email: string, code: string): Promise<OtpVerifyResult> {
  return verifyOtpForIdentifier(normalizeEmailAddress(email), code);
}

export type EmailOtpResult =
  | { ok: true; code: string; expiresAtMs: number }
  | { ok: false; reason: string };

/**
 * Instant email OTP (zero-cost, no SIM/API needed): generates the same
 * 6-digit code, stored hashed against the email identifier. Delivery is
 * the student's own mailbox via the mail app / copy-paste — the code is
 * returned for the mailto deep-link the UI opens.
 */
export async function issueEmailOtp(email: string): Promise<EmailOtpResult> {
  const identifier = normalizeEmailAddress(email);
  if (!isValidOtpEmail(identifier)) {
    return { ok: false, reason: 'Enter a valid email address.' };
  }
  const code = randomOtpCode();
  const expiresAtMs = Date.now() + OTP_TTL_MS;
  writePending(
    {
      phone: identifier,
      channel: 'email',
      codeHash: await sha256Hex(`${identifier}:${code}`),
      expiresAtMs,
      attemptsLeft: OTP_MAX_ATTEMPTS,
    },
    'email',
  );
  return { ok: true, code, expiresAtMs };
}

/** mailto deep-link prefilled with the email OTP (zero-cost delivery). */
export function buildEmailOtpLink(email: string, code: string): string {
  const subject = encodeURIComponent('Your AbhyasOS verification code');
  const body = encodeURIComponent(
    `Your AbhyasOS verification code is: ${code}. Valid for 10 minutes. Do not share it.`
  );
  return `mailto:${normalizeEmailAddress(email)}?subject=${subject}&body=${body}`;
}

const WA_TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomQuickVerifyToken(): string {
  const bytes = new Uint8Array(10);
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => WA_TOKEN_ALPHABET[b % WA_TOKEN_ALPHABET.length]).join('');
}

export type WhatsAppQuickVerifyResult =
  | { ok: true; token: string; deepLink: string; expiresAtMs: number }
  | { ok: false; reason: string };

/**
 * Zero-cost WhatsApp Quick-Verify: a one-time token the student sends in
 * 1 tap via wa.me; entering the same token back in the app verifies the
 * number. No paid Business API number required yet.
 */
export async function issueWhatsAppQuickVerifyToken(
  phone: string
): Promise<WhatsAppQuickVerifyResult> {
  const trimmed = String(phone || '').trim();
  if (!isValidOtpPhone(trimmed)) {
    return { ok: false, reason: 'Enter a valid mobile number (10 digits).' };
  }
  const normalized = normalizePhoneDigits(trimmed);
  const token = randomQuickVerifyToken();
  const expiresAtMs = Date.now() + OTP_TTL_MS;
  writePending({
    phone: normalized,
    channel: 'whatsapp',
    codeHash: await sha256Hex(`${normalized}:${token}`),
    expiresAtMs,
    attemptsLeft: OTP_MAX_ATTEMPTS,
  });
  return {
    ok: true,
    token,
    expiresAtMs,
    deepLink: buildWhatsAppOtpLink(normalized, token),
  };
}

// --- Future-ready Meta WhatsApp Cloud API (toggleable, off by default) ---
export interface WhatsAppCloudApiConfig {
  enabled: boolean;
  phoneNumberId: string;
  accessToken: string;
  templateName: string;
}

const WA_CLOUD_CONFIG_KEY = 'abhyasos.whatsappCloudApiConfig.v1';

const DEFAULT_WA_CLOUD_CONFIG: WhatsAppCloudApiConfig = {
  enabled: false,
  phoneNumberId: '',
  accessToken: '',
  templateName: 'abhyasos_otp',
};

export function getWhatsAppCloudApiConfig(): WhatsAppCloudApiConfig {
  try {
    const raw = localStorage.getItem(WA_CLOUD_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_WA_CLOUD_CONFIG };
    const parsed = JSON.parse(raw) as Partial<WhatsAppCloudApiConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      phoneNumberId: String(parsed.phoneNumberId || ''),
      accessToken: String(parsed.accessToken || ''),
      templateName: String(parsed.templateName || DEFAULT_WA_CLOUD_CONFIG.templateName),
    };
  } catch {
    return { ...DEFAULT_WA_CLOUD_CONFIG };
  }
}

export function setWhatsAppCloudApiConfig(
  patch: Partial<WhatsAppCloudApiConfig>
): WhatsAppCloudApiConfig {
  const merged = { ...getWhatsAppCloudApiConfig(), ...patch };
  try {
    localStorage.setItem(WA_CLOUD_CONFIG_KEY, JSON.stringify(merged));
  } catch {
    // storage unavailable — config simply does not persist
  }
  return merged;
}

/**
 * Future hook: when the Admin has enabled the WhatsApp Cloud API toggle
 * with a Phone Number ID + access token, fire the OTP template message
 * directly via the Meta Graph API. Until then this returns not-configured
 * and callers fall back to the zero-cost wa.me deep-link.
 */
export async function deliverViaWhatsAppCloudApi(
  phone: string,
  codeOrToken: string,
  overrideConfig?: WhatsAppCloudApiConfig
): Promise<{ ok: boolean; reason?: string }> {
  const cfg = overrideConfig ?? getWhatsAppCloudApiConfig();
  if (!cfg.enabled || !cfg.phoneNumberId || !cfg.accessToken) {
    return { ok: false, reason: 'WhatsApp Cloud API not configured (deep-link fallback active).' };
  }
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${cfg.phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalizePhoneDigits(phone),
        type: 'template',
        template: {
          name: cfg.templateName || 'abhyasos_otp',
          language: { code: 'en_US' },
          components: [
            { type: 'body', parameters: [{ type: 'text', text: codeOrToken }] },
          ],
        },
      }),
    });
    return res.ok ? { ok: true } : { ok: false, reason: `WhatsApp Cloud API HTTP ${res.status}` };
  } catch {
    return { ok: false, reason: 'WhatsApp Cloud API network error (deep-link fallback active).' };
  }
}

// OTP verified-flags in localStorage (VERIFIED_PHONE_KEY / VERIFIED_EMAIL_KEY) are
// UI display hints only and MUST NEVER gate anything sensitive (auth, admin, vault, etc.).
export function getVerifiedPhone(): string {
  try {
    return localStorage.getItem(VERIFIED_PHONE_KEY) || '';
  } catch {
    return '';
  }
}

export function describeOtpVerifyFailure(result: Exclude<OtpVerifyResult, { ok: true }>): string {
  switch (result.reason) {
    case 'no_pending':
      return 'No OTP was requested for this number yet — tap Send OTP first.';
    case 'expired':
      return 'This OTP expired (10 minutes). Please request a new one.';
    case 'wrong_code':
      return `Wrong code — ${result.attemptsLeft ?? 0} attempt(s) left.`;
    case 'too_many_attempts':
      return 'Too many wrong attempts. Please request a new OTP.';
  }
}
