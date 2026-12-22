import { masterAuth, masterDb, ensureMasterFirebaseReady, OperationType, handleFirestoreError, verifyMasterAdminAuth } from '@web/services/masterFirebase';

export interface ContentCdnPublishedKeyEntry {
  key: string;
  publishedAt: string;
  contentVersion?: string;
}

export interface ContentCdnConfig {
  workerApiUrl: string;
  r2PublicUrl: string;
  cacheTtlHours: number;
  enableEdgeCache: boolean;
  contentVersion?: string;
  lastPublishedKeys?: ContentCdnPublishedKeyEntry[];
  updatedAt?: string;
  updatedBy?: string;
}

/**
 * Single source of truth for content CDN endpoints (web + portal + app).
 * Priority: build-time env (VITE_CONTENT_API_URL / VITE_R2_PUBLIC_URL)
 * > Firestore `app_config/content_cdn` runtime override (admin panel)
 * > hardcoded production defaults below.
 */
const envWorkerUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_CONTENT_API_URL
    ? String(import.meta.env.VITE_CONTENT_API_URL).trim()
    : '';
const envR2Url =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_R2_PUBLIC_URL
    ? String(import.meta.env.VITE_R2_PUBLIC_URL).trim()
    : '';

export const DEFAULT_WORKER_API_URL =
  envWorkerUrl && /^https:\/\//i.test(envWorkerUrl)
    ? envWorkerUrl.replace(/\/+$/, '')
    : 'https://abhyasos.dpdns.org/api/content';
export const DEFAULT_R2_PUBLIC_URL =
  envR2Url && /^https:\/\//i.test(envR2Url)
    ? envR2Url.replace(/\/+$/, '')
    : 'https://abhyasos.dpdns.org/r2';
export const CDN_CONFIG_STORAGE_KEY = 'abhyasos_content_cdn_v1';
const EDGE_IDB_NAME = 'abhyasos_edge_content_v1';
const EDGE_IDB_STORE = 'assets';
const EDGE_CACHE_STORAGE = 'abhyasos-edge-cdn-v1';

export const DEFAULT_CONTENT_CDN_CONFIG: ContentCdnConfig = {
  workerApiUrl: DEFAULT_WORKER_API_URL,
  r2PublicUrl: DEFAULT_R2_PUBLIC_URL,
  cacheTtlHours: 168,
  enableEdgeCache: true,
};

function sanitizeBaseUrl(raw: unknown, fallback: string): string {
  const s = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  if (!s) return fallback;
  if (/^https:\/\//i.test(s)) return s;
  return fallback;
}

export function getContentCdnConfigSync(): ContentCdnConfig {
  try {
    const raw = localStorage.getItem(CDN_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONTENT_CDN_CONFIG };
    const parsed = JSON.parse(raw) as Partial<ContentCdnConfig>;
    return {
      workerApiUrl: sanitizeBaseUrl(parsed.workerApiUrl, DEFAULT_WORKER_API_URL),
      r2PublicUrl: sanitizeBaseUrl(parsed.r2PublicUrl, DEFAULT_R2_PUBLIC_URL),
      cacheTtlHours: Math.max(1, Math.min(720, Number(parsed.cacheTtlHours || 168))),
      enableEdgeCache: parsed.enableEdgeCache !== false,
      contentVersion: typeof parsed.contentVersion === 'string' ? parsed.contentVersion : undefined,
      lastPublishedKeys: Array.isArray(parsed.lastPublishedKeys) ? parsed.lastPublishedKeys.slice(0, 12) : undefined,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
      updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : undefined,
    };
  } catch {
    return { ...DEFAULT_CONTENT_CDN_CONFIG };
  }
}

function cacheContentCdnConfigLocally(cfg: ContentCdnConfig): void {
  try {
    localStorage.setItem(CDN_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadContentCdnConfig(): Promise<ContentCdnConfig> {
  const local = getContentCdnConfigSync();
  await ensureMasterFirebaseReady();
  if (!masterDb) return local;
  try {
    const { doc, getDoc } = await import('firebase/firestore');
    const snap = await getDoc(doc(masterDb, 'app_config', 'content_cdn'));
    if (!snap.exists()) return local;
    const d = snap.data() as Record<string, unknown>;
    const resolved: ContentCdnConfig = {
      workerApiUrl: sanitizeBaseUrl(d.workerApiUrl, DEFAULT_WORKER_API_URL),
      r2PublicUrl: sanitizeBaseUrl(d.r2PublicUrl, DEFAULT_R2_PUBLIC_URL),
      cacheTtlHours: Math.max(1, Math.min(720, Number(d.cacheTtlHours || 168))),
      enableEdgeCache: d.enableEdgeCache !== false,
      contentVersion: typeof d.contentVersion === 'string' ? d.contentVersion : undefined,
      lastPublishedKeys: Array.isArray(d.lastPublishedKeys)
        ? (d.lastPublishedKeys as ContentCdnPublishedKeyEntry[]).slice(0, 12)
        : undefined,
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
    };
    cacheContentCdnConfigLocally(resolved);
    return resolved;
  } catch {
    return local;
  }
}

export function subscribeContentCdnConfig(
  callback: (_cfg: ContentCdnConfig) => void,
): () => void {
  callback(getContentCdnConfigSync());
  let unsubSnap: (() => void) | null = null;
  let disposed = false;
  void (async () => {
    await ensureMasterFirebaseReady();
    if (disposed || !masterDb) return;
    const { doc, onSnapshot } = await import('firebase/firestore');
    if (disposed || !masterDb) return;
    unsubSnap = onSnapshot(
      doc(masterDb, 'app_config', 'content_cdn'),
      (snap) => {
        if (!snap.exists()) {
          callback(getContentCdnConfigSync());
          return;
        }
        const d = snap.data() as Record<string, unknown>;
        const resolved: ContentCdnConfig = {
          workerApiUrl: sanitizeBaseUrl(d.workerApiUrl, DEFAULT_WORKER_API_URL),
          r2PublicUrl: sanitizeBaseUrl(d.r2PublicUrl, DEFAULT_R2_PUBLIC_URL),
          cacheTtlHours: Math.max(1, Math.min(720, Number(d.cacheTtlHours || 168))),
          enableEdgeCache: d.enableEdgeCache !== false,
          contentVersion: typeof d.contentVersion === 'string' ? d.contentVersion : undefined,
          lastPublishedKeys: Array.isArray(d.lastPublishedKeys)
            ? (d.lastPublishedKeys as ContentCdnPublishedKeyEntry[]).slice(0, 12)
            : undefined,
          updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
          updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
        };
        cacheContentCdnConfigLocally(resolved);
        callback(resolved);
      },
      () => {
        callback(getContentCdnConfigSync());
      },
    );
  })().catch(() => undefined);
  return () => {
    disposed = true;
    if (unsubSnap) unsubSnap();
  };
}

export async function saveContentCdnConfig(cfg: Partial<ContentCdnConfig>): Promise<ContentCdnConfig> {
  await ensureMasterFirebaseReady();
  const verified = await verifyMasterAdminAuth();
  const current = getContentCdnConfigSync();
  const next: ContentCdnConfig = {
    workerApiUrl: sanitizeBaseUrl(cfg.workerApiUrl ?? current.workerApiUrl, DEFAULT_WORKER_API_URL),
    r2PublicUrl: sanitizeBaseUrl(cfg.r2PublicUrl ?? current.r2PublicUrl, DEFAULT_R2_PUBLIC_URL),
    cacheTtlHours: Math.max(1, Math.min(720, Number(cfg.cacheTtlHours ?? current.cacheTtlHours ?? 168))),
    enableEdgeCache: cfg.enableEdgeCache !== undefined ? Boolean(cfg.enableEdgeCache) : current.enableEdgeCache,
    updatedAt: new Date().toISOString(),
    updatedBy: verified.email || masterAuth?.currentUser?.email || 'admin',
  };
  if (masterDb) {
    try {
      const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
      await setDoc(
        doc(masterDb, 'app_config', 'content_cdn'),
        {
          ...next,
          serverUpdatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'app_config/content_cdn');
      throw err;
    }
  }
  cacheContentCdnConfigLocally(next);
  return next;
}

function normalizeContentPath(relativePath: string): string {
  return relativePath
    .trim()
    .replace(/^\.?\//, '')
    .replace(/^notes_data\//, '');
}

export function resolveEdgeAssetUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  const cfg = getContentCdnConfigSync();
  const clean = normalizeContentPath(relativePath);
  if (clean.endsWith('.pdf') || clean.startsWith('ebooks/') || clean.startsWith('ota/')) {
    return `${cfg.r2PublicUrl}/${clean}`;
  }
  return `${cfg.workerApiUrl}/${clean}`;
}

interface CachedEdgeEntry {
  key: string;
  data: unknown;
  cachedAt: number;
}

let edgeIdbPromise: Promise<IDBDatabase | null> | null = null;

function openEdgeIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (edgeIdbPromise) return edgeIdbPromise;
  edgeIdbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(EDGE_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(EDGE_IDB_STORE)) {
          db.createObjectStore(EDGE_IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // ignore close errors
          }
          edgeIdbPromise = null;
        };
        db.onclose = () => {
          edgeIdbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        edgeIdbPromise = null;
        resolve(null);
      };
    } catch {
      edgeIdbPromise = null;
      resolve(null);
    }
  });
  return edgeIdbPromise;
}

async function readIdbEntry(key: string, maxAgeMs: number): Promise<unknown | null> {
  const db = await openEdgeIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(EDGE_IDB_STORE, 'readonly');
      const req = tx.objectStore(EDGE_IDB_STORE).get(key);
      req.onsuccess = () => {
        const row = req.result as CachedEdgeEntry | undefined;
        if (!row || Date.now() - Number(row.cachedAt || 0) > maxAgeMs) {
          resolve(null);
          return;
        }
        resolve(row.data);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbEntry(key: string, data: unknown): Promise<void> {
  const db = await openEdgeIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(EDGE_IDB_STORE, 'readwrite');
      tx.objectStore(EDGE_IDB_STORE).put({ key, data, cachedAt: Date.now() } satisfies CachedEdgeEntry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function readCacheStorageJson(url: string, maxAgeMs: number): Promise<unknown | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(EDGE_CACHE_STORAGE);
    const match = await cache.match(url);
    if (!match) return null;
    const cachedAtHeader = Number(match.headers.get('X-Abhyas-Cached-At') || 0);
    if (maxAgeMs < Number.MAX_SAFE_INTEGER) {
      if (!cachedAtHeader || Date.now() - cachedAtHeader > maxAgeMs) {
        return null;
      }
    }
    return await match.json();
  } catch {
    return null;
  }
}

async function writeCacheStorageJson(url: string, data: unknown): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(EDGE_CACHE_STORAGE);
    const resp = new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Abhyas-Cached-At': String(Date.now()),
      },
    });
    await cache.put(url, resp);
  } catch {
    // ignore CacheStorage quota errors
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 8000,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const ctrl = new AbortController();
  const onExternalAbort = () => ctrl.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      ctrl.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }
}

export async function isEdgeContentCached(relativePath: string): Promise<boolean> {
  const cfg = getContentCdnConfigSync();
  if (!cfg.enableEdgeCache) return false;
  const clean = normalizeContentPath(relativePath);
  const maxAgeMs = Math.max(1, cfg.cacheTtlHours) * 3600 * 1000;
  const idbHit = await readIdbEntry(clean, maxAgeMs);
  if (idbHit !== null) return true;
  const workerUrl = `${cfg.workerApiUrl}/${clean}`;
  const csHit = await readCacheStorageJson(workerUrl, maxAgeMs);
  return csHit !== null;
}

const edgeFetchInFlight = new Map<string, Promise<unknown>>();

export async function fetchEdgeContentJson<T>(
  relativePath: string,
  options?: { forceRefresh?: boolean; signal?: AbortSignal },
): Promise<T> {
  if (options?.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  const clean = normalizeContentPath(relativePath);
  const canDedupe = !options?.forceRefresh && !options?.signal;
  if (canDedupe) {
    const existing = edgeFetchInFlight.get(clean);
    if (existing) return existing as Promise<T>;
  }

  const run = (async (): Promise<T> => {
    const cfg = getContentCdnConfigSync();
    const workerUrl = `${cfg.workerApiUrl}/${clean}`;
    const r2Url = `${cfg.r2PublicUrl}/${clean}`;
    const localUrl = `./notes_data/${clean}`;
    const maxAgeMs = Math.max(1, cfg.cacheTtlHours) * 3600 * 1000;

    if (!options?.forceRefresh && cfg.enableEdgeCache) {
      const idbHit = await readIdbEntry(clean, maxAgeMs);
      if (idbHit !== null) return idbHit as T;
      const csHit = await readCacheStorageJson(workerUrl, maxAgeMs);
      if (csHit !== null) {
        // Backfill IDB in background so callers receive cached data immediately.
        void writeIdbEntry(clean, csHit).catch(() => undefined);
        return csHit as T;
      }
    }

    const candidates = [workerUrl, r2Url, localUrl];
    let lastErr: unknown = null;
    for (const url of candidates) {
      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      try {
        const resp = await fetchWithTimeout(
          url,
          { cache: options?.forceRefresh ? 'no-store' : 'default' },
          url === workerUrl ? 6000 : 8000,
          options?.signal,
        );
        if (!resp.ok) {
          lastErr = new Error(`HTTP ${resp.status} for ${url}`);
          continue;
        }
        const data = (await resp.json()) as T;
        if (cfg.enableEdgeCache) {
          // Persist cache in background without blocking UI render.
          void Promise.allSettled([
            writeIdbEntry(clean, data),
            writeCacheStorageJson(workerUrl, data),
          ]);
        }
        return data;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' && options?.signal?.aborted) {
          throw err;
        }
        lastErr = err;
      }
    }

    // Offline fallback: return stale IDB/CacheStorage copy if network failed
    const staleIdb = await readIdbEntry(clean, Number.MAX_SAFE_INTEGER);
    if (staleIdb !== null) return staleIdb as T;
    const staleCs = await readCacheStorageJson(workerUrl, Number.MAX_SAFE_INTEGER);
    if (staleCs !== null) return staleCs as T;

    throw lastErr instanceof Error ? lastErr : new Error(`Failed to load edge content: ${clean}`);
  })();

  if (canDedupe) {
    edgeFetchInFlight.set(clean, run);
    void run.finally(() => {
      if (edgeFetchInFlight.get(clean) === run) {
        edgeFetchInFlight.delete(clean);
      }
    });
  }
  return run;
}

export async function publishContentToCloudflare(params: {
  path: string;
  content: string | Blob;
  contentType?: string;
}): Promise<{
  ok: boolean;
  url: string;
  message: string;
  key?: string;
  contentVersion?: string;
  publishedAt?: string;
}> {
  const cfg = getContentCdnConfigSync();
  const clean = normalizeContentPath(params.path);
  const targetUrl = `${cfg.workerApiUrl}/publish?path=${encodeURIComponent(clean)}`;
  const idToken = masterAuth?.currentUser ? await masterAuth.currentUser.getIdToken() : '';

  const headers: Record<string, string> = {
    'Content-Type': params.contentType || 'application/json',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }

  const resp = await fetchWithTimeout(
    targetUrl,
    {
      method: 'PUT',
      headers,
      body: params.content,
    },
    20000,
  );

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Cloudflare Worker returned HTTP ${resp.status}: ${text || resp.statusText}`);
  }

  const workerBody = (await resp.json().catch(() => ({}))) as {
    key?: string;
    contentVersion?: string;
    publishedAt?: string;
  };
  const publishedKey = workerBody.key || clean;
  const publishedAt = workerBody.publishedAt || new Date().toISOString();
  const contentVersion = workerBody.contentVersion || '';

  if (typeof params.content === 'string' && clean.endsWith('.json')) {
    try {
      const parsed = JSON.parse(params.content);
      await writeIdbEntry(clean, parsed);
      await writeCacheStorageJson(`${cfg.workerApiUrl}/${clean}`, parsed);
    } catch {
      // ignore if non-JSON string
    }
  }

  const nextKeys: ContentCdnPublishedKeyEntry[] = [
    { key: publishedKey, publishedAt, ...(contentVersion ? { contentVersion } : {}) },
    ...(cfg.lastPublishedKeys || []).filter((entry) => entry.key !== publishedKey),
  ].slice(0, 12);
  cacheContentCdnConfigLocally({
    ...cfg,
    ...(contentVersion ? { contentVersion } : {}),
    lastPublishedKeys: nextKeys,
  });

  return {
    ok: true,
    url: `${cfg.r2PublicUrl}/${clean}`,
    key: publishedKey,
    contentVersion: contentVersion || undefined,
    publishedAt,
    message: `Published ${publishedKey} to Cloudflare R2 & Worker edge${contentVersion ? ` (${contentVersion})` : ''}.`,
  };
}

export async function getEdgeCacheStats(): Promise<{ idbEntries: number; cacheStorageEntries: number }> {
  let idbEntries = 0;
  let cacheStorageEntries = 0;
  const db = await openEdgeIdb();
  if (db) {
    idbEntries = await new Promise<number>((resolve) => {
      try {
        const tx = db.transaction(EDGE_IDB_STORE, 'readonly');
        const req = tx.objectStore(EDGE_IDB_STORE).count();
        req.onsuccess = () => resolve(Number(req.result || 0));
        req.onerror = () => resolve(0);
      } catch {
        resolve(0);
      }
    });
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(EDGE_CACHE_STORAGE);
      const keys = await cache.keys();
      cacheStorageEntries = keys.length;
    } catch {
      cacheStorageEntries = 0;
    }
  }
  return { idbEntries, cacheStorageEntries };
}

export async function testCloudflareCdnHealth(
  cfgOverride?: Partial<ContentCdnConfig>,
): Promise<{ ok: boolean; status: number; latencyMs: number; endpoint: string; detail: string }> {
  const current = getContentCdnConfigSync();
  const workerBase = sanitizeBaseUrl(cfgOverride?.workerApiUrl ?? current.workerApiUrl, DEFAULT_WORKER_API_URL);
  const endpoint = `${workerBase}/health`;
  const started = Date.now();
  try {
    const resp = await fetch(endpoint, { method: 'GET', cache: 'no-store' });
    const latencyMs = Date.now() - started;
    if (resp.ok) {
      return { ok: true, status: resp.status, latencyMs, endpoint, detail: 'Worker API reachable' };
    }
    const idxUrl = `${workerBase}/notes_data/subjects_index.json`;
    const idxResp = await fetch(idxUrl, { method: 'HEAD', cache: 'no-store' }).catch(() => null);
    if (idxResp && idxResp.ok) {
      return {
        ok: true,
        status: idxResp.status,
        latencyMs: Date.now() - started,
        endpoint: idxUrl,
        detail: 'Edge content bucket reachable',
      };
    }
    return { ok: false, status: resp.status, latencyMs, endpoint, detail: `HTTP ${resp.status}` };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      endpoint,
      detail: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function clearEdgeContentCache(): Promise<void> {
  const db = await openEdgeIdb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(EDGE_IDB_STORE, 'readwrite');
        tx.objectStore(EDGE_IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  if (typeof caches !== 'undefined') {
    try {
      await caches.delete(EDGE_CACHE_STORAGE);
    } catch {
      // ignore
    }
  }
}
