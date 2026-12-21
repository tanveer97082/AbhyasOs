import {
  APP_FEATURES_CATALOG,
  checkFeatureEnabledForProfile,
  resolveFeatureRestrictionScopes,
  type AppFeatureId,
  type FeatureControlsConfig,
} from './profileBuilderShared';
import { THEME_PRESETS } from './themeRegistry';

export const KNOWN_THEME_IDS: string[] = [
  'system',
  ...THEME_PRESETS.map((p) => p.id),
];
const KNOWN_THEME_ID_SET = new Set<string>(KNOWN_THEME_IDS);

export function isKnownThemeId(id: string): boolean {
  return KNOWN_THEME_ID_SET.has(id);
}

export function sanitizeAllowedThemesList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item.trim();
    if (!KNOWN_THEME_ID_SET.has(clean) || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 16) break;
  }
  return out;
}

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

/**
 * Resolves which themes a user is allowed to select.
 * - If theme_picker resolves to false -> pickerAllowed: false, allowedThemes: []
 * - Admin (not in viewAsRole) -> all known themes allowed
 * - Scope allowedThemes overrides global allowedThemes when non-empty
 * - Empty/absent global & scope -> all known themes allowed
 * - Unknown IDs are filtered out; if filtering yields 0 themes, clamp to ['abhyas-dark']
 */
export function resolveAllowedThemes(ctx: {
  grants?: FeatureGrantMap | null;
  profileScope: FeatureProfileScope;
  controls: FeatureControlsConfig;
  role?: string | null;
  viewAsRole?: string | null;
}): {
  pickerAllowed: boolean;
  allowedThemes: string[];
  defaultTheme: string;
} {
  const pickerAllowed = resolveFeatureAccess('theme_picker', ctx);
  if (!pickerAllowed) {
    return {
      pickerAllowed: false,
      allowedThemes: [],
      defaultTheme: 'abhyas-dark',
    };
  }
  if (ctx.role === 'admin' && !ctx.viewAsRole) {
    return {
      pickerAllowed: true,
      allowedThemes: [...KNOWN_THEME_IDS],
      defaultTheme: 'abhyas-dark',
    };
  }
  const scopeMap = ctx.controls?.scopes || {};
  const scopes = resolveFeatureRestrictionScopes(ctx.profileScope);
  let chosen: string[] | null = null;
  let hadConfiguredList = false;
  for (const scopeId of scopes) {
    const rawScopeThemes = scopeMap[scopeId]?.allowedThemes;
    if (Array.isArray(rawScopeThemes) && rawScopeThemes.length > 0) {
      hadConfiguredList = true;
      const valid = sanitizeAllowedThemesList(rawScopeThemes);
      if (valid.length > 0) {
        chosen = valid;
        break;
      }
    }
  }
  if (!chosen) {
    const rawGlobal = ctx.controls?.allowedThemes;
    if (Array.isArray(rawGlobal) && rawGlobal.length > 0) {
      hadConfiguredList = true;
      chosen = sanitizeAllowedThemesList(rawGlobal);
    }
  }
  let allowedThemes: string[];
  if (!hadConfiguredList) {
    allowedThemes = [...KNOWN_THEME_IDS];
  } else if (!chosen || chosen.length === 0) {
    allowedThemes = ['abhyas-dark'];
  } else {
    allowedThemes = chosen;
  }
  const defaultTheme = allowedThemes.includes('abhyas-dark')
    ? 'abhyas-dark'
    : (allowedThemes.find((t) => t !== 'system') || allowedThemes[0] || 'abhyas-dark');
  return {
    pickerAllowed: true,
    allowedThemes,
    defaultTheme,
  };
}
