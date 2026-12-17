import {
  APP_FEATURES_CATALOG,
  checkFeatureEnabledForProfile,
  type AppFeatureId,
  type FeatureControlsConfig,
} from './profileBuilderShared';

export type FeatureProfileScope = Parameters<typeof checkFeatureEnabledForProfile>[1];

export interface FeatureGrantRecord {
  featureId: AppFeatureId;
  enabled: boolean;
  grantedBy?: string;
  grantedAtIso?: string;
  note?: string;
}

export type FeatureGrantMap = Partial<Record<AppFeatureId, FeatureGrantRecord>>;

const VALID_FEATURE_IDS = new Set<string>(APP_FEATURES_CATALOG.map((f) => f.id));

export function isKnownFeatureId(id: string): id is AppFeatureId {
  return VALID_FEATURE_IDS.has(id);
}

export function sanitizeFeatureGrantsMap(raw: unknown): FeatureGrantMap {
  const out: FeatureGrantMap = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!isKnownFeatureId(k) || !v || typeof v !== 'object') continue;
    const obj = v as Record<string, unknown>;
    if (typeof obj.enabled !== 'boolean') continue;
    const rec: FeatureGrantRecord = {
      featureId: k,
      enabled: obj.enabled,
    };
    if (typeof obj.grantedBy === 'string' && obj.grantedBy.trim()) {
      rec.grantedBy = obj.grantedBy.trim().slice(0, 128);
    }
    if (typeof obj.grantedAtIso === 'string' && obj.grantedAtIso.trim()) {
      rec.grantedAtIso = obj.grantedAtIso.trim().slice(0, 48);
    }
    if (typeof obj.note === 'string' && obj.note.trim()) {
      rec.note = obj.note.trim().slice(0, 120);
    }
    out[k] = rec;
  }
  return out;
}

/**
 * Deterministic per-user feature resolution order:
 *   1. Admin bypass (when role === 'admin' and not previewing via viewAsRole) -> true
 *   2. Per-user explicit grant (true or false) -> grant.enabled
 *   3. Profile-scope global controls (app_config/feature_controls)
 *   4. Default -> true
 */
export function resolveFeatureAccess(
  featureId: AppFeatureId,
  ctx: {
    grants?: FeatureGrantMap | null;
    profileScope: FeatureProfileScope;
    controls: FeatureControlsConfig;
    role?: string | null;
    viewAsRole?: string | null;
  },
): boolean {
  if (ctx.role === 'admin' && !ctx.viewAsRole) {
    return true;
  }
  const grant = ctx.grants?.[featureId];
  if (grant && typeof grant.enabled === 'boolean') {
    return grant.enabled;
  }
  return checkFeatureEnabledForProfile(featureId, ctx.profileScope, ctx.controls).enabled;
}
