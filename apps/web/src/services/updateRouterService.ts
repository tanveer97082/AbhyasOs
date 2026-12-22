// OEM Store Update Router config (Firestore `app_config/update_router`,
// mirrored to public/ + android assets by scripts/sync-and-manifest.mjs from the
// repo-root `update_router.json`).
//
// Strict hidden-until-published rule: unless the global router is enabled
// AND the device's detected OEM store is marked published, no store badge
// or button is rendered anywhere in the student UI and updates keep flowing
// through the standard GitHub OTA path. Values are cached in localStorage
// and replayed synchronously on offline launches.

import type { Unsubscribe } from 'firebase/firestore';
import {
  masterAuth,
  masterDb,
  ensureFirebaseDb,
  subscribeSignedInMasterDb,
  verifyMasterAdminAuth,
  type MasterUserProfile,
} from './masterFirebase';

export type OemStoreKey = 'vivo' | 'xiaomi' | 'samsung' | 'oppo_realme_oneplus' | 'indus';

export interface OemStoreConfig {
  published: boolean;
  url: string;
  packageName: string;
}

export interface UpdateRouterConfig {
  globalOemRouterEnabled: boolean;
  stores: Record<string, OemStoreConfig>;
}

export const OEM_STORE_LABELS: Record<string, string> = {
  vivo: 'Vivo V-Appstore',
  xiaomi: 'Xiaomi GetApps',
  samsung: 'Samsung Galaxy Store',
  oppo_realme_oneplus: 'Oppo / Realme App Market',
  indus: 'Indus Appstore',
};

const MARKET_LINK = 'market://details?id=com.abhyasos.prep';

export const DEFAULT_UPDATE_ROUTER_CONFIG: UpdateRouterConfig = {
  globalOemRouterEnabled: false,
  stores: {
    vivo: { published: false, url: MARKET_LINK, packageName: 'com.bbk.appstore' },
    xiaomi: { published: false, url: MARKET_LINK, packageName: 'com.xiaomi.mipicks' },
    samsung: {
      published: false,
      url: 'https://galaxystore.samsung.com/detail/com.abhyasos.prep',
      packageName: 'com.sec.android.app.samsungapps',
    },
    oppo_realme_oneplus: {
      published: false,
      url: MARKET_LINK,
      packageName: 'com.heytap.market',
    },
    indus: {
      published: false,
      url: 'https://www.indusappstore.com/apps/com.abhyasos.prep/',
      packageName: 'com.indus.appstore',
    },
  },
};

const ROUTER_CACHE_KEY = 'abhyasos.updateRouterCache.v1';

function normalizeStoreConfig(raw: unknown, fallback: OemStoreConfig): OemStoreConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const record = raw as Record<string, unknown>;
  return {
    published: Boolean(record.published),
    url: String(record.url || fallback.url),
    packageName: String(record.packageName || fallback.packageName),
  };
}

export function normalizeUpdateRouterConfig(
  data: Record<string, unknown> | null
): UpdateRouterConfig {
  if (!data) {
    return {
      globalOemRouterEnabled: false,
      stores: JSON.parse(JSON.stringify(DEFAULT_UPDATE_ROUTER_CONFIG.stores)) as Record<
        string,
        OemStoreConfig
      >,
    };
  }
  const rawStores = (data.stores || {}) as Record<string, unknown>;
  const stores: Record<string, OemStoreConfig> = {};
  for (const [key, fallback] of Object.entries(DEFAULT_UPDATE_ROUTER_CONFIG.stores)) {
    stores[key] = normalizeStoreConfig(rawStores[key], fallback);
  }
  return {
    globalOemRouterEnabled: Boolean(data.globalOemRouterEnabled),
    stores,
  };
}

function readCachedUpdateRouter(): UpdateRouterConfig | null {
  try {
    const raw = localStorage.getItem(ROUTER_CACHE_KEY);
    if (!raw) return null;
    return normalizeUpdateRouterConfig(JSON.parse(raw) as Record<string, unknown>);
  } catch {
    return null;
  }
}

function writeCachedUpdateRouter(config: UpdateRouterConfig): void {
  try {
    localStorage.setItem(ROUTER_CACHE_KEY, JSON.stringify(config));
  } catch {
    // storage unavailable — in-memory config still applies this session
  }
}

export async function loadUpdateRouterConfig(): Promise<UpdateRouterConfig> {
  const cached = readCachedUpdateRouter();
  // Signed-out/guest sessions use the cached (or default) config: never pull
  // the Firestore SDK just to read a public config document.
  if (!masterAuth?.currentUser || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return cached ?? normalizeUpdateRouterConfig(null);
  }
  try {
    if (!(await ensureFirebaseDb()) || !masterDb) {
      return cached ?? normalizeUpdateRouterConfig(null);
    }
    const { doc, getDoc } = await import('firebase/firestore');
    const snap = await getDoc(doc(masterDb, 'app_config', 'update_router'));
    const fresh = normalizeUpdateRouterConfig(
      snap.exists() ? (snap.data() as Record<string, unknown>) : null
    );
    writeCachedUpdateRouter(fresh);
    return fresh;
  } catch {
    return cached ?? normalizeUpdateRouterConfig(null);
  }
}

export function listenUpdateRouterConfig(
  callback: (_config: UpdateRouterConfig) => void
): Unsubscribe {
  const cached = readCachedUpdateRouter();
  callback(cached ?? normalizeUpdateRouterConfig(null));
  // Attach the snapshot listener only for a signed-in session so guest /
  // signed-out boots never download the Firestore SDK.
  return subscribeSignedInMasterDb(async (db) => {
    const { doc, onSnapshot } = await import('firebase/firestore');
    return onSnapshot(
      doc(db, 'app_config', 'update_router'),
      (snap) => {
        const fresh = normalizeUpdateRouterConfig(
          snap.exists() ? (snap.data() as Record<string, unknown>) : null
        );
        writeCachedUpdateRouter(fresh);
        callback(fresh);
      },
      () => {
        const offline = readCachedUpdateRouter();
        if (offline) callback(offline);
      }
    );
  });
}

/** Admin-only save (mirrored by firestore.rules `app_config` admin write). */
export async function saveUpdateRouterConfig(
  caller: MasterUserProfile | null,
  config: UpdateRouterConfig
): Promise<void> {
  const verified = await verifyMasterAdminAuth(caller);
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  const normalized = normalizeUpdateRouterConfig(config as unknown as Record<string, unknown>);
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(
    doc(masterDb, 'app_config', 'update_router'),
    {
      ...normalized,
      updatedBy: verified.uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  writeCachedUpdateRouter(normalized);
}

/**
 * Resolve the visible store for a detected OEM key.
 * Returns null while the router is disabled or that store is unpublished —
 * callers must render nothing in that case (GitHub OTA remains the path).
 */
export function resolveVisibleOemStore(
  config: UpdateRouterConfig | null,
  oemKey: string | null | undefined
): { key: string; label: string; url: string; packageName: string } | null {
  if (!config?.globalOemRouterEnabled) return null;
  const key = String(oemKey || 'indus');
  const store = config.stores[key] || config.stores.indus;
  if (!store?.published) return null;
  return {
    key,
    label: OEM_STORE_LABELS[key] || 'App Store',
    url: store.url,
    packageName: store.packageName,
  };
}
