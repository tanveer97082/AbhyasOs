#!/usr/bin/env node
/**
 * get-firebase-id-token.mjs — Phase 3 seed helper.
 *
 * Signs in with the admin email/password from `.env.local` (FIREBASE_ADMIN_EMAIL /
 * FIREBASE_ADMIN_PASSWORD) via the Firebase Auth REST API and writes the
 * resulting ID token back into `.env.local` as FIREBASE_ID_TOKEN, which
 * scripts/publish-r2.mjs then uses for the R2 seed upload.
 *
 * Security rules:
 * - Credentials live ONLY in .env.local (gitignored). Never commit them,
 *   never paste them in chat, never pass them as CLI args.
 * - This script never prints the password or the token — only email/uid/expiry.
 * - Firebase ID tokens expire after ~1 hour; re-run this script to refresh.
 *
 * Usage:
 *   1. Put FIREBASE_ADMIN_EMAIL=... and FIREBASE_ADMIN_PASSWORD=... in .env.local
 *   2. node scripts/get-firebase-id-token.mjs
 *   3. node scripts/publish-r2.mjs --full
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENV_LOCAL = path.join(ROOT, '.env.local');
const APPLET_CONFIG = path.join(ROOT, 'firebase-applet-config.json');

function readEnvFile(file) {
  const map = {};
  if (!fs.existsSync(file)) return map;
  for (const rawLine of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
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

const env = readEnvFile(ENV_LOCAL);
const email = env.FIREBASE_ADMIN_EMAIL || '';
const password = env.FIREBASE_ADMIN_PASSWORD || '';
if (!email || !password) {
  console.error('[get-firebase-id-token] ERROR: FIREBASE_ADMIN_EMAIL / FIREBASE_ADMIN_PASSWORD missing in .env.local');
  console.error('  Add them in the repo root .env.local (gitignored), e.g.:');
  console.error('    FIREBASE_ADMIN_EMAIL=you@example.com');
  console.error('    FIREBASE_ADMIN_PASSWORD=********');
  process.exit(1);
}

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

const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password, returnSecureToken: true }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok || !body.idToken) {
  const msg = body?.error?.message || `HTTP ${res.status}`;
  console.error(`[get-firebase-id-token] ERROR: sign-in failed (${msg}). Check FIREBASE_ADMIN_EMAIL/PASSWORD in .env.local.`);
  process.exit(1);
}

writeEnvKey(ENV_LOCAL, 'FIREBASE_ID_TOKEN', body.idToken);
console.log(`[get-firebase-id-token] OK signed in as ${body.email || email} uid=${body.localId || ''} expiresIn=${body.expiresIn || '?'}s`);
console.log('[get-firebase-id-token] FIREBASE_ID_TOKEN written to .env.local (valid ~1 hour). Next: node scripts/publish-r2.mjs --full');
