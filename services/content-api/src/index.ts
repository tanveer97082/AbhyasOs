/**
 * AbhyasOS Content API — Cloudflare Worker (single backend for all roles).
 *
 * Routes (also reachable on workers.dev without the prefixes):
 *   GET  /api/content/health                       -> { ok: true, ... }
 *   GET  /api/content/<key>  |  /r2/<key>           -> object from R2 (public read, student-safe)
 *   PUT  /api/content/publish?path=<key>            -> write object to R2 (ADMIN ONLY)
 *   POST /api/content/otp/whatsapp                 -> send WhatsApp OTP via Meta Graph API (META_WHATSAPP_TOKEN secret)
 *
 * Key canonicalisation: clients ask for content in two forms
 * (`biology/ch01.json` and `notes_data/biology/ch01.json`) — both resolve to the
 * R2 key `notes_data/biology/ch01.json`. `ebooks/…`, `ota/…` and the two
 * top-level manifest JSONs keep their literal key.
 *
 * Publish auth (fail-closed): the request must carry a valid Firebase ID token
 * (RS256 verified against Google's public JWKS, see
 * https://firebase.google.com/docs/auth/admin/verify-id-tokens) whose email is
 * verified AND who is either on the ADMIN_EMAILS allowlist or whose Firestore
 * users/{uid} document has role == "admin" (same rule as verifyMasterAdminAuth
 * in src/services/masterFirebase.ts). Hiding the admin UI is NOT the security
 * boundary — this check is.
 */

interface R2Range {
  offset?: number;
  length?: number;
  suffix?: number;
}

interface R2ObjectLike {
  size: number;
  etag: string;
  httpEtag: string;
  uploaded?: Date;
  httpMetadata?: { contentType?: string };
  range?: { offset?: number; length?: number; suffix?: number };
  body: ReadableStream | null;
}

interface R2BucketLike {
  get(key: string, opts?: { range?: R2Range }): Promise<R2ObjectLike | null>;
  head(key: string): Promise<R2ObjectLike | null>;
  put(
    key: string,
    value: ReadableStream | string | ArrayBuffer,
    opts?: { httpMetadata?: { contentType?: string } },
  ): Promise<R2ObjectLike>;
}

/** Minimal ExecutionContext surface used by this Worker (avoids a workers-types dep). */
interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

interface CacheLike {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
  delete?(key: string): Promise<boolean>;
}

interface Env {
  CONTENT: R2BucketLike;
  FIREBASE_PROJECT_ID: string;
  FIRESTORE_DATABASE_ID?: string;
  ADMIN_EMAILS?: string;
  MAX_PUBLISH_BYTES?: string;
  META_WHATSAPP_TOKEN?: string;
  META_WHATSAPP_PHONE_ID?: string;
}

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const JWKS_CACHE_MS = 50 * 60 * 1000;
const TOP_LEVEL_KEYS = new Set(['ota_manifest.json', 'update_router.json']);
const SEGMENT_RE = /^[A-Za-z0-9._-]+$/;
const PUBLISH_EXTENSIONS = new Set(['.json', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.txt']);
const EXT_CONTENT_TYPES: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function jsonResponse(status: number, body: unknown, extra?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extra ?? {}),
    },
  });
}

function withCors(headers: HeadersInit = {}): Headers {
  const h = new Headers(headers);
  h.set('Access-Control-Allow-Origin', '*');
  h.set('Access-Control-Allow-Methods', 'GET, HEAD, PUT, POST, OPTIONS');
  h.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, Range');
  h.set('Access-Control-Expose-Headers', 'Content-Length, Content-Range, ETag, Accept-Ranges');
  h.set('Access-Control-Max-Age', '86400');
  return h;
}

function extensionOf(key: string): string {
  const dot = key.lastIndexOf('.');
  return dot >= 0 ? key.slice(dot).toLowerCase() : '';
}

/**
 * Canonical R2 key for any client-supplied path. Returns null when the path
 * is unsafe (traversal, backslashes, empty/oversized segments, ...).
 */
function canonicalKey(raw: string): string | null {
  let p = raw.trim();
  try {
    p = decodeURIComponent(p);
  } catch {
    return null;
  }
  p = p.replace(/^\/+/, '').replace(/^\.\//, '').replace(/\/+$/, '');
  // Strip route prefixes in any combination ("/api/content/…", "/r2/…").
  for (;;) {
    if (p.startsWith('api/content/')) p = p.slice('api/content/'.length);
    else if (p.startsWith('r2/')) p = p.slice(3);
    else break;
  }
  if (!p || p.length > 1024 || p.includes('\\') || /[\u0000-\u001f]/.test(p)) return null;
  const segments = p.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || !SEGMENT_RE.test(seg)) return null;
  }
  if (p.startsWith('ebooks/') || p.startsWith('ota/') || TOP_LEVEL_KEYS.has(p)) return p;
  if (p.startsWith('notes_data/')) return p;
  return `notes_data/${p}`;
}

/** Candidate keys to try on read: canonical first, then the bare form. */
function readCandidates(rawPath: string): string[] {
  const canon = canonicalKey(rawPath);
  if (!canon) return [];
  const bare = canon.startsWith('notes_data/') ? canon.slice('notes_data/'.length) : canon;
  return [...new Set([canon, bare])];
}

/** Strip the route prefix; returns the content path ('' for service root). */
function restPath(pathname: string): string {
  if (pathname === '/api/content' || pathname === '/r2') return '';
  if (pathname.startsWith('/api/content/')) return pathname.slice('/api/content/'.length);
  if (pathname.startsWith('/r2/')) return pathname.slice(3);
  return pathname.replace(/^\/+/, '');
}

function parseRange(header: string | null): R2Range | undefined {
  if (!header) return undefined;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return undefined;
  const [, start, end] = m;
  if (start === '' && end === '') return undefined;
  if (start === '') {
    const suffix = Number(end);
    return Number.isSafeInteger(suffix) && suffix > 0 ? { suffix } : undefined;
  }
  const offset = Number(start);
  if (!Number.isSafeInteger(offset) || offset < 0) return undefined;
  if (end === '') return { offset };
  const endNum = Number(end);
  if (!Number.isSafeInteger(endNum) || endNum < offset) return undefined;
  return { offset, length: endNum - offset + 1 };
}

function serveContentType(key: string, stored?: string): string {
  const ext = extensionOf(key);
  // Never serve uploaded HTML/SVG as active content on this origin.
  if (ext === '.html') return 'text/plain; charset=utf-8';
  return stored && stored.length <= 128 ? stored : (EXT_CONTENT_TYPES[ext] ?? 'application/octet-stream');
}

// ---------------------------------------------------------------------------
// Firebase ID token verification (RS256 via Google JWKS — no secret needed)
// ---------------------------------------------------------------------------

interface SigningJwk extends JsonWebKey {
  kid?: string;
}

interface JwkSet {
  keys: SigningJwk[];
}

let jwksCache: { keys: SigningJwk[]; expiresAt: number } | null = null;

async function getSigningKey(kid: string, forceRefresh: boolean): Promise<SigningJwk | null> {
  if (!forceRefresh && jwksCache && Date.now() < jwksCache.expiresAt) {
    const hit = jwksCache.keys.find((k) => k.kid === kid);
    if (hit) return hit;
  }
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error(`JWKS fetch failed: HTTP ${res.status}`);
  const jwks = (await res.json()) as JwkSet;
  jwksCache = { keys: jwks.keys ?? [], expiresAt: Date.now() + JWKS_CACHE_MS };
  return jwksCache.keys.find((k) => k.kid === kid) ?? null;
}

function base64UrlDecode(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

interface FirebaseClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
  iss?: string;
  aud?: string;
  exp?: number;
  iat?: number;
}

async function verifyFirebaseToken(token: string, projectId: string): Promise<FirebaseClaims> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('malformed token');
  const [h, p, s] = parts;
  const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(h))) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) throw new Error('unsupported token header');

  let jwk = await getSigningKey(header.kid, false);
  if (!jwk) jwk = await getSigningKey(header.kid, true);
  if (!jwk) throw new Error('unknown signing key');

  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    base64UrlDecode(s) as BufferSource,
    new TextEncoder().encode(`${h}.${p}`),
  );
  if (!ok) throw new Error('bad signature');

  const claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(p))) as FirebaseClaims;
  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('bad issuer');
  if (claims.aud !== projectId) throw new Error('bad audience');
  if (!claims.sub || claims.sub.length > 128) throw new Error('bad subject');
  if (typeof claims.exp !== 'number' || claims.exp <= now) throw new Error('token expired');
  if (typeof claims.iat === 'number' && claims.iat > now + 300) throw new Error('token not yet valid');
  return claims;
}

/** True when the verified caller is an admin (allowlist email or Firestore role). */
async function isAdminCaller(claims: FirebaseClaims, rawToken: string, env: Env): Promise<boolean> {
  if (claims.email_verified !== true) return false;
  const email = (claims.email ?? '').toLowerCase();
  const allowlist = (env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (email && allowlist.includes(email)) return true;

  const db = env.FIRESTORE_DATABASE_ID || '(default)';
  const dbSegment = db === '(default)' ? '(default)' : encodeURIComponent(db);
  const url =
    `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}` +
    `/databases/${dbSegment}/documents/users/${encodeURIComponent(claims.sub)}`;
  let res: Response;
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${rawToken}` } });
  } catch {
    return false; // fail closed — upstream unreachable means no publish
  }
  if (!res.ok) return false;
  const doc = (await res.json()) as { fields?: { role?: { stringValue?: string } } };
  return doc.fields?.role?.stringValue === 'admin';
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

async function handleHealth(env: Env): Promise<Response> {
  const whatsappConfigured = Boolean(
    (env.META_WHATSAPP_TOKEN ?? '').trim() && (env.META_WHATSAPP_PHONE_ID ?? '').trim(),
  );
  return jsonResponse(
    200,
    { ok: true, service: 'abhyasos-content-api', whatsappConfigured, time: new Date().toISOString() },
    withCors(),
  );
}

async function handlePublish(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'PUT' && request.method !== 'POST') {
    return jsonResponse(405, { error: 'method_not_allowed' }, withCors({ Allow: 'PUT, POST' }));
  }
  const auth = request.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice('Bearer '.length).trim() : '';
  if (!token) {
    return jsonResponse(401, { error: 'unauthorized', detail: 'Admin sign-in required.' }, withCors());
  }

  let claims: FirebaseClaims;
  try {
    claims = await verifyFirebaseToken(token, env.FIREBASE_PROJECT_ID);
  } catch {
    return jsonResponse(401, { error: 'unauthorized', detail: 'Invalid or expired token.' }, withCors());
  }
  if (!(await isAdminCaller(claims, token, env))) {
    return jsonResponse(403, { error: 'forbidden', detail: 'Admin role required.' }, withCors());
  }

  const rawPath = new URL(request.url).searchParams.get('path') ?? '';
  const key = canonicalKey(rawPath);
  if (!key) {
    return jsonResponse(400, { error: 'bad_path', detail: 'Missing or unsafe publish path.' }, withCors());
  }
  if (!PUBLISH_EXTENSIONS.has(extensionOf(key))) {
    return jsonResponse(415, { error: 'unsupported_media_type', detail: 'Publish allows .json/.pdf/images/.txt only.' }, withCors());
  }

  const maxBytes = Number(env.MAX_PUBLISH_BYTES ?? '') || 200 * 1024 * 1024;
  const declared = Number(request.headers.get('Content-Length') ?? '');
  if (Number.isFinite(declared) && declared > maxBytes) {
    return jsonResponse(413, { error: 'payload_too_large', detail: `Limit is ${maxBytes} bytes.` }, withCors());
  }

  const givenType = (request.headers.get('Content-Type') ?? '').split(';')[0].trim();
  const contentType =
    givenType && givenType.length <= 128 && !/[\u0000-\u001f]/.test(givenType)
      ? givenType
      : (EXT_CONTENT_TYPES[extensionOf(key)] ?? 'application/octet-stream');

  const bodyBuf = request.body ? await request.arrayBuffer() : new ArrayBuffer(0);
  if (bodyBuf.byteLength > maxBytes) {
    return jsonResponse(413, { error: 'payload_too_large', detail: `Actual payload exceeds ${maxBytes} bytes.` }, withCors());
  }

  const obj = await env.CONTENT.put(key, bodyBuf, {
    httpMetadata: { contentType },
  });
  const cache = (globalThis as { caches?: { default?: CacheLike } }).caches?.default;
  if (cache && typeof cache.delete === 'function') {
    for (const cand of readCandidates(key)) {
      try {
        await cache.delete(internalCacheKey(cand));
      } catch {
        // ignore cache purge errors
      }
    }
  }
  return jsonResponse(
    200,
    { ok: true, key, etag: obj.httpEtag || obj.etag, size: obj.size, contentVersion: String(Date.now()) },
    withCors(),
  );
}

function internalCacheKey(key: string): string {
  return `https://abhyasos-content.internal/v2/${key}`;
}

function formatEtag(obj: Pick<R2ObjectLike, 'httpEtag' | 'etag'>): string {
  const raw = obj.httpEtag || (obj.etag ? `"${obj.etag.replace(/"/g, '')}"` : '');
  if (!raw) return '';
  return raw.startsWith('"') || raw.startsWith('W/"') ? raw : `"${raw}"`;
}

async function handleGet(
  request: Request,
  env: Env,
  rawPath: string,
  ctx: ExecutionContextLike,
): Promise<Response> {
  const candidates = readCandidates(rawPath);
  if (candidates.length === 0) {
    return jsonResponse(404, { error: 'not_found' }, withCors());
  }
  const isHead = request.method === 'HEAD';
  const range = isHead ? undefined : parseRange(request.headers.get('Range'));
  const cache = (globalThis as { caches?: { default?: CacheLike } }).caches?.default;
  const cacheKey = internalCacheKey(candidates[0]);

  if (!isHead && !range && cache) {
    const hit = await cache.match(cacheKey).catch(() => undefined);
    if (hit) {
      let stale = false;
      try {
        let headObj: R2ObjectLike | null = null;
        for (const key of candidates) {
          headObj = await env.CONTENT.head(key);
          if (headObj) break;
        }
        if (headObj) {
          const liveEtag = formatEtag(headObj);
          const cachedEtag = hit.headers.get('ETag') ?? '';
          if (liveEtag && liveEtag !== cachedEtag) {
            stale = true;
          }
        }
      } catch {
        // R2 head failed — fall back to serving cached response (zero egress bytes)
      }
      if (!stale) {
        return new Response(hit.body, { status: hit.status, headers: withCors(hit.headers) });
      }
    }
  }

  let obj: R2ObjectLike | null = null;
  let usedKey = candidates[0];
  for (const key of candidates) {
    obj = isHead ? await env.CONTENT.head(key) : await env.CONTENT.get(key, range ? { range } : undefined);
    if (obj) {
      usedKey = key;
      break;
    }
  }
  if (!obj) {
    return jsonResponse(404, { error: 'not_found' }, withCors());
  }

  const headers = withCors();
  headers.set('Content-Type', serveContentType(usedKey, obj.httpMetadata?.contentType));
  const isBundleIndex = usedKey === 'notes_data/bundles/index.json' || usedKey === 'bundles/index.json';
  headers.set(
    'Cache-Control',
    isBundleIndex
      ? 'public, max-age=300, stale-while-revalidate=600'
      : 'public, max-age=86400, stale-while-revalidate=604800',
  );
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
  headers.set('Accept-Ranges', 'bytes');
  const etag = formatEtag(obj);
  if (etag) headers.set('ETag', etag);
  if (obj.uploaded) headers.set('Last-Modified', obj.uploaded.toUTCString());

  let status = 200;
  if (range && obj.range) {
    const offset = obj.range.offset ?? 0;
    const length = obj.range.length ?? obj.size - offset;
    status = 206;
    headers.set('Content-Length', String(length));
    headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${obj.size}`);
  } else {
    headers.set('Content-Length', String(obj.size));
  }

  const response = new Response(isHead ? null : (obj.body as BodyInit | null), { status, headers });
  if (!isHead && status === 200 && cache && !range) {
    ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => undefined));
  }
  return response;
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

async function handleWhatsAppOtp(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse(405, { ok: false, error: 'method_not_allowed' }, withCors({ Allow: 'POST' }));
  }
  const token = (env.META_WHATSAPP_TOKEN ?? '').trim();
  if (!token) {
    return jsonResponse(
      503,
      { ok: false, error: 'whatsapp_not_configured', detail: 'META_WHATSAPP_TOKEN secret is not set on the Worker.' },
      withCors(),
    );
  }
  let body: { phone?: string; code?: string; templateName?: string; phoneNumberId?: string; languageCode?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(400, { ok: false, error: 'invalid_json' }, withCors());
  }
  const rawDigits = String(body.phone ?? '').replace(/\D/g, '');
  const toPhone = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
  if (!/^\d{10,15}$/.test(toPhone)) {
    return jsonResponse(400, { ok: false, error: 'invalid_phone' }, withCors());
  }
  const code = String(body.code ?? '').trim();
  if (!code || code.length > 32 || !/^[A-Za-z0-9_-]+$/.test(code)) {
    return jsonResponse(400, { ok: false, error: 'invalid_code' }, withCors());
  }
  const phoneNumberId = String(env.META_WHATSAPP_PHONE_ID ?? body.phoneNumberId ?? '').trim();
  if (!/^\d{5,30}$/.test(phoneNumberId)) {
    return jsonResponse(
      503,
      { ok: false, error: 'whatsapp_phone_id_missing', detail: 'META_WHATSAPP_PHONE_ID or valid phoneNumberId is required.' },
      withCors(),
    );
  }
  const templateName = String(body.templateName || 'abhyasos_otp').trim().slice(0, 64) || 'abhyasos_otp';
  const languageCode = String(body.languageCode || 'en_US').trim().slice(0, 16) || 'en_US';

  const metaResp = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: toPhone,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
      },
    }),
  });
  if (!metaResp.ok) {
    return jsonResponse(502, { ok: false, error: 'meta_api_error', status: metaResp.status }, withCors());
  }
  return jsonResponse(200, { ok: true }, withCors());
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContextLike): Promise<Response> {
    try {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: withCors() });
      }
      const rest = restPath(new URL(request.url).pathname);
      if (rest === 'health') return await handleHealth(env);
      if (rest === 'publish') return await handlePublish(request, env);
      if (rest === 'otp/whatsapp') return await handleWhatsAppOtp(request, env);
      if (rest === '') {
        return jsonResponse(
          200,
          {
            ok: true,
            service: 'abhyasos-content-api',
            endpoints: ['GET /api/content/<key>', 'GET /r2/<key>', 'PUT /api/content/publish?path=<key> (admin)'],
          },
          withCors(),
        );
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return jsonResponse(405, { error: 'method_not_allowed' }, withCors({ Allow: 'GET, HEAD' }));
      }
      return await handleGet(request, env, rest, ctx);
    } catch (err) {
      console.error('abhyasos-content-api error', err);
      return jsonResponse(500, { error: 'internal_error' }, withCors());
    }
  },
};
