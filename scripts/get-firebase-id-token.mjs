#!/usr/bin/env node
/**
 * get-firebase-id-token.mjs — Phase 3 seed helper.
 *
 * Mints a Firebase ID token and writes it to `.env.local` as
 * FIREBASE_ID_TOKEN for scripts/publish-r2.mjs. Two modes:
 *
 * Mode A (preferred when admin account is Google sign-in only):
 *   Service-account custom-token exchange. Put a Firebase service-account
 *   JSON at repo root as `service-account.json` (gitignored — Console →
 *   Project settings → Service accounts → Generate new private key).
 *   The script signs a custom token (uid from FIREBASE_SA_TOKEN_UID or
 *   "r2-seed-admin", email claim = allowlisted ADMIN_EMAILS first entry
 *   from services/content-api/wrangler.toml, overridable via
 *   FIREBASE_TOKEN_EMAIL) and exchanges it for an ID token. The Worker
 *   accepts it via the ADMIN_EMAILS allowlist branch.
 *
 * Mode B (email/password accounts):
 *   FIREBASE_ADMIN_EMAIL / FIREBASE_ADMIN_PASSWORD in .env.local →
 *   identitytoolkit signInWithPassword.
 *
 * Security rules:
 * - Credentials/keys live ONLY in gitignored local files (.env.local,
 *   service-account.json). Never commit them, never paste in chat,
 *   never pass as CLI args.
 * - This script never prints passwords, private keys, or the token.
 * - Firebase ID tokens expire after ~1 hour; re-run to refresh.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENV_LOCAL = path.join(ROOT, '.env.local');
const APPLET_CONFIG = path.join(ROOT, 'firebase-applet-config.json');
const WRANGLER_TOML = path.join(ROOT, 'services', 'content-api', 'wrangler.toml');

function readEnvFile(file) {
  const map = {};
  if (!fs.existsSync(file)) return map;
  for (const rawLine of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line
      .slice(eq + 1)
      .trim()
      .replace(/^"(.*)"$/, '$1')
      .replace(/^'(.*)'$/, '$1');
    if (key) map[key] = val;
  }
  return map;
}

function writeEnvKey(file, key, value) {
  let lines = [];
  if (fs.existsSync(file)) lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const prefix = `${key}=`;
  const idx = lines.findIndex((l) => l.trim().startsWith(prefix));
  const next = `${prefix}${value}`;
  if (idx >= 0) lines[idx] = next;
  else lines.push(next);
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

const env = { ...readEnvFile(ENV_LOCAL), ...process.env };

let apiKey = '';
try {
  apiKey = JSON.parse(fs.readFileSync(APPLET_CONFIG, 'utf8')).apiKey || '';
} catch {
  // fall through
}
if (!apiKey) {
  console.error('[get-firebase-id-token] ERROR: Firebase web apiKey not found in firebase-applet-config.json');
  process.exit(1);
}

function fail(msg) {
  console.error(`[get-firebase-id-token] ERROR: ${msg}`);
  process.exit(1);
}

function resolveServiceAccount() {
  const explicit = (env.FIREBASE_SERVICE_ACCOUNT_FILE || '').trim();
  const candidates = [];
  if (explicit) candidates.push(path.resolve(ROOT, explicit));
  candidates.push(path.join(ROOT, 'service-account.json'));
  try {
    for (const name of fs.readdirSync(ROOT)) {
      if (/firebase-adminsdk.*\.json$/i.test(name) || /-service-account\.json$/i.test(name)) {
        candidates.push(path.join(ROOT, name));
      }
    }
  } catch {
    // ignore
  }
  for (const cand of candidates) {
    if (fs.existsSync(cand)) return cand;
  }
  return null;
}

function firstAllowlistEmail() {
  const override = (env.FIREBASE_TOKEN_EMAIL || '').trim();
  if (override) return override;
  try {
    const toml = fs.readFileSync(WRANGLER_TOML, 'utf8');
    const m = toml.match(/ADMIN_EMAILS\s*=\s*"([^"]+)"/);
    if (m) {
      const first = m[1].split(',').map((s) => s.trim()).filter(Boolean)[0];
      if (first) return first;
    }
  } catch {
    // fall through
  }
  return '';
}

async function exchangeCustomToken(customJwt) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: customJwt, returnSecureToken: true }),
    },
  );
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.idToken) {
    fail(`custom-token exchange failed (${body?.error?.message || `HTTP ${res.status}`})`);
  }
  return body;
}

async function mintViaServiceAccount(saFile) {
  let sa;
  try {
    sa = JSON.parse(fs.readFileSync(saFile, 'utf8'));
  } catch {
    fail(`service account file not parseable JSON: ${path.basename(saFile)}`);
  }
  if (!sa.client_email || !sa.private_key) {
    fail('service account JSON missing client_email/private_key — download a fresh key from Firebase Console → Project settings → Service accounts.');
  }
  const emailClaim = firstAllowlistEmail();
  if (!emailClaim) {
    fail('no allowlisted email claim available — set FIREBASE_TOKEN_EMAIL in .env.local to an ADMIN_EMAILS address.');
  }
  const uid = (env.FIREBASE_SA_TOKEN_UID || '').trim() || 'r2-seed-admin';
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: sa.client_email,
    sub: sa.client_email,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: now,
    exp: now + 3600,
    uid,
    claims: { email: emailClaim, email_verified: true },
  };
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  const signature = signer.sign(sa.private_key);
  const customJwt = `${unsigned}.${b64url(signature)}`;
  const body = await exchangeCustomToken(customJwt);
  return { idToken: body.idToken, uid: body.localId || uid, email: emailClaim, expiresIn: body.expiresIn, mode: 'service-account' };
}

async function mintViaPassword() {
  const email = (env.FIREBASE_ADMIN_EMAIL || '').trim();
  const password = env.FIREBASE_ADMIN_PASSWORD || '';
  if (!email || !password) {
    fail(
      'no service-account.json found and FIREBASE_ADMIN_EMAIL/PASSWORD missing in .env.local. ' +
        'Either drop service-account.json in repo root (recommended) or fill FIREBASE_ADMIN_EMAIL/FIREBASE_ADMIN_PASSWORD in .env.local.',
    );
  }
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.idToken) {
    fail(`password sign-in failed (${body?.error?.message || `HTTP ${res.status}`}). If this account is Google sign-in only, use service-account.json instead.`);
  }
  return { idToken: body.idToken, uid: body.localId || '', email: body.email || email, expiresIn: body.expiresIn, mode: 'password' };
}

const saFile = resolveServiceAccount();
const minted = saFile ? await mintViaServiceAccount(saFile) : await mintViaPassword();
writeEnvKey(ENV_LOCAL, 'FIREBASE_ID_TOKEN', minted.idToken);
console.log(`[get-firebase-id-token] OK mode=${minted.mode} email=${minted.email} uid=${minted.uid} expiresIn=${minted.expiresIn || '?'}s`);
console.log('[get-firebase-id-token] FIREBASE_ID_TOKEN written to .env.local (valid ~1 hour). Next: node scripts/publish-r2.mjs --full');
