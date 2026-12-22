import { masterAuth, masterDb, ensureMasterFirebaseReady, verifyMasterAdminAuth, type MasterUserProfile } from './masterFirebase';
import {
  APP_FEATURES_CATALOG,
  FEATURE_CONTROL_SCOPES,
  DEFAULT_FEATURE_CONTROLS,
  checkFeatureEnabledForProfile,
  type AppFeatureId,
  type AppFeatureMeta,
  type FeatureScopeOption,
  type ScopeFeatureFlags,
  type FeatureControlsConfig,
} from '@shared/utils/profileBuilderShared';
import { sanitizeAllowedThemesList } from '@shared/utils/featureEntitlementsShared';

export {
  APP_FEATURES_CATALOG,
  FEATURE_CONTROL_SCOPES,
  DEFAULT_FEATURE_CONTROLS,
  type AppFeatureId,
  type AppFeatureMeta,
  type FeatureScopeOption,
  type ScopeFeatureFlags,
  type FeatureControlsConfig,
};

export const FEATURE_CONTROLS_CACHE_KEY = 'abhyasos.featureControls.v1';

const VALID_FEATURE_SET = new Set<string>(APP_FEATURES_CATALOG.map((f) => f.id));
const VALID_SCOPE_SET = new Set<string>(FEATURE_CONTROL_SCOPES.map((s) => s.id));

export function normalizeFeatureControls(raw: unknown): FeatureControlsConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_FEATURE_CONTROLS, allowedThemes: [], scopes: {} };
  }
  const obj = raw as Record<string, unknown>;
  const scopesOut: Record<string, ScopeFeatureFlags> = {};
  const rawScopes = obj.scopes && typeof obj.scopes === 'object' ? (obj.scopes as Record<string, unknown>) : {};
  for (const [scopeId, val] of Object.entries(rawScopes)) {
    if (!VALID_SCOPE_SET.has(scopeId) || !val || typeof val !== 'object') continue;
    const flags: ScopeFeatureFlags = {};
    for (const [featId, enabled] of Object.entries(val as Record<string, unknown>)) {
      if (featId === 'allowedThemes') continue;
      if (VALID_FEATURE_SET.has(featId) && typeof enabled === 'boolean' && !enabled) {
        flags[featId as AppFeatureId] = false;
      }
    }
    const scopeAllowed = sanitizeAllowedThemesList((val as Record<string, unknown>).allowedThemes);
    if (scopeAllowed.length > 0) {
      flags.allowedThemes = scopeAllowed;
    }
    if (Object.keys(flags).length > 0) {
      scopesOut[scopeId] = flags;
    }
  }
  return {
    version: Number(obj.version) || 1,
    updatedAtIso: String(obj.updatedAtIso || ''),
    restrictionMessageEn:
      String(obj.restrictionMessageEn || '').trim() || DEFAULT_FEATURE_CONTROLS.restrictionMessageEn,
    restrictionMessageHi:
      String(obj.restrictionMessageHi || '').trim() || DEFAULT_FEATURE_CONTROLS.restrictionMessageHi,
    allowedThemes: sanitizeAllowedThemesList(obj.allowedThemes),
    scopes: scopesOut,
  };
}

export function readCachedFeatureControls(): FeatureControlsConfig {
  try {
    const raw = localStorage.getItem(FEATURE_CONTROLS_CACHE_KEY);
    if (!raw) return { ...DEFAULT_FEATURE_CONTROLS, scopes: {} };
    return normalizeFeatureControls(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_FEATURE_CONTROLS, scopes: {} };
  }
}

export function writeCachedFeatureControls(config: FeatureControlsConfig): void {
  const norm = normalizeFeatureControls(config);
  try {
    localStorage.setItem(FEATURE_CONTROLS_CACHE_KEY, JSON.stringify(norm));
  } catch {
    // ignore storage errors
  }
  try {
    const w = window as unknown as {
      AndroidBridge?: { setFeatureControlsJson?: (_json: string) => void };
    };
    w.AndroidBridge?.setFeatureControlsJson?.(JSON.stringify(norm));
  } catch {
    // ignore bridge sync errors
  }
}

async function featureControlsRef() {
  const { doc } = await import('firebase/firestore');
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  return doc(masterDb, 'app_config', 'feature_controls');
}

export async function loadFeatureControls(): Promise<FeatureControlsConfig> {
  const cached = readCachedFeatureControls();
  await ensureMasterFirebaseReady();
  if (!masterDb || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return cached;
  }
  try {
    const { getDoc } = await import('firebase/firestore');
    const snap = await getDoc(await featureControlsRef());
    const fresh = normalizeFeatureControls(snap.exists() ? snap.data() : null);
    writeCachedFeatureControls(fresh);
    return fresh;
  } catch {
    return cached;
  }
}

export function listenFeatureControls(
  callback: (_cfg: FeatureControlsConfig) => void,
): () => void {
  const cached = readCachedFeatureControls();
  callback(cached);
  let unsubSnap: (() => void) | null = null;
  let disposed = false;
  void (async () => {
    await ensureMasterFirebaseReady();
    if (disposed || !masterDb || !masterAuth?.currentUser) return;
    const { onSnapshot } = await import('firebase/firestore');
    const ref = await featureControlsRef();
    if (disposed) return;
    unsubSnap = onSnapshot(
      ref,
      (snap) => {
        const fresh = normalizeFeatureControls(snap.exists() ? snap.data() : null);
        writeCachedFeatureControls(fresh);
        callback(fresh);
      },
      () => {
        callback(readCachedFeatureControls());
      },
    );
  })().catch(() => undefined);
  return () => {
    disposed = true;
    if (unsubSnap) unsubSnap();
  };
}

export async function saveFeatureControls(
  profile: MasterUserProfile | null,
  config: FeatureControlsConfig,
): Promise<FeatureControlsConfig> {
  await ensureMasterFirebaseReady();
  const norm: FeatureControlsConfig = {
    ...normalizeFeatureControls(config),
    updatedAtIso: new Date().toISOString(),
  };
  if (masterDb && profile) {
    await verifyMasterAdminAuth(profile);
    const { serverTimestamp, setDoc } = await import('firebase/firestore');
    await setDoc(
      await featureControlsRef(),
      {
        ...norm,
        updatedBy: profile.email,
        updatedAt: serverTimestamp(),
      },
      { merge: false },
    );
  } else if (masterDb) {
    await verifyMasterAdminAuth();
  }
  writeCachedFeatureControls(norm);
  return norm;
}

export function getFeatureRestrictionReason(
  featureId: AppFeatureId,
  profile: {
    classLevel?: unknown;
    board?: unknown;
    goalCategory?: unknown;
    targetTrackId?: unknown;
  },
  config?: FeatureControlsConfig,
): { enabled: boolean; restrictedByScope: string | null } {
  return checkFeatureEnabledForProfile(featureId, profile, config || readCachedFeatureControls());
}

export function isFeatureEnabledForProfile(
  featureId: AppFeatureId,
  profile: {
    classLevel?: unknown;
    board?: unknown;
    goalCategory?: unknown;
    targetTrackId?: unknown;
  },
  config?: FeatureControlsConfig,
): boolean {
  return getFeatureRestrictionReason(featureId, profile, config).enabled;
}
