// Uninstall-protection helpers shared between the WebView UI and the native
// DeviceAdmin guard. The derivation here MUST stay byte-identical to the
// Kotlin implementation in MainActivity's bridge
// (`uninstallApprovalCodeFor`): SHA-256 of
// "abhyasos-deviceadmin-v1:<uid>:<yyyy-MM-dd UTC>", first 8 hex chars
// parsed as an integer, modulo 1,000,000, zero-padded to 6 digits.
// This is a shared offline derivation for owner-approved uninstalls;
// a server-issued code can replace it later behind the same interface.

const UNINSTALL_SALT = 'abhyasos-deviceadmin-v1';

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoObj && typeof cryptoObj.subtle?.digest === 'function') {
    const digest = await cryptoObj.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv:${hash.toString(16)}`;
}

/** Hash an Admin/Parent PIN before it is stored natively (never store raw). */
export async function hashAdminPin(pin: string): Promise<string> {
  return sha256Hex(`pin:${UNINSTALL_SALT}:${String(pin || '').trim()}`);
}

/**
 * Derive today's 6-digit uninstall approval code for a student UID.
 * The Owner/Admin Console shows this code; the student enters it in the
 * app, and the native guard re-derives + compares it (today/yesterday).
 */
export async function deriveUninstallApprovalCode(
  uid: string,
  date: Date = new Date()
): Promise<string> {
  const day = date.toISOString().slice(0, 10); // UTC yyyy-MM-dd
  const hex = await sha256Hex(`${UNINSTALL_SALT}:${String(uid || '').trim()}:${day}`);
  const numeric = parseInt(hex.slice(0, 8), 16) % 1_000_000;
  return String(numeric).padStart(6, '0');
}
