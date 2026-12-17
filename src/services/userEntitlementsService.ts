import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  masterAuth,
  masterDb,
  OperationType,
  handleFirestoreError,
  verifyMasterAdminAuth,
  type MasterUserProfile,
} from './masterFirebase';
import { writeAdminAuditLog } from './adminInspectorService';
import {
  isKnownFeatureId,
  resolveFeatureAccess,
  sanitizeFeatureGrantsMap,
  type FeatureGrantMap,
  type FeatureGrantRecord,
} from '../utils/featureEntitlementsShared';
import type { AppFeatureId } from '../utils/profileBuilderShared';

export {
  isKnownFeatureId,
  resolveFeatureAccess,
  sanitizeFeatureGrantsMap,
  type FeatureGrantMap,
  type FeatureGrantRecord,
};

export const FEATURE_GRANTS_CACHE_PREFIX = 'abhyasos.featureGrants.v1.';

function cacheKeyForUid(uid: string): string {
  return `${FEATURE_GRANTS_CACHE_PREFIX}${uid}`;
}

export function getCachedFeatureGrants(uid: string): FeatureGrantMap {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return {};
  try {
    const raw = localStorage.getItem(cacheKeyForUid(cleanUid));
    if (!raw) return {};
    return sanitizeFeatureGrantsMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveCachedFeatureGrants(uid: string, grants: FeatureGrantMap): void {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return;
  try {
    localStorage.setItem(cacheKeyForUid(cleanUid), JSON.stringify(sanitizeFeatureGrantsMap(grants)));
  } catch {
    // ignore storage quota errors
  }
}

function toIsoString(val: unknown): string | undefined {
  if (typeof val === 'string' && val.trim()) return val.trim();
  if (val && typeof val === 'object' && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

export async function loadFeatureGrants(uid: string): Promise<FeatureGrantMap> {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return {};
  const cached = getCachedFeatureGrants(cleanUid);
  if (!masterDb || !masterAuth?.currentUser) return cached;
  const colPath = `users/${cleanUid}/feature_grants`;
  try {
    const snap = await getDocs(collection(masterDb, 'users', cleanUid, 'feature_grants'));
    const next: FeatureGrantMap = {};
    snap.docs.forEach((d) => {
      if (!isKnownFeatureId(d.id)) return;
      const x = d.data() as Record<string, unknown>;
      if (typeof x.enabled !== 'boolean') return;
      next[d.id] = {
        featureId: d.id,
        enabled: x.enabled,
        grantedBy: typeof x.grantedBy === 'string' ? x.grantedBy : undefined,
        grantedAtIso: toIsoString(x.grantedAt) || toIsoString(x.updatedAt),
        note: typeof x.note === 'string' ? x.note.slice(0, 120) : undefined,
      };
    });
    saveCachedFeatureGrants(cleanUid, next);
    return next;
  } catch {
    return cached;
  }
}

export async function listFeatureGrants(uid: string): Promise<FeatureGrantRecord[]> {
  const map = await loadFeatureGrants(uid);
  return Object.values(map).filter((r): r is FeatureGrantRecord => Boolean(r));
}

export async function setFeatureGrant(params: {
  callerProfile: MasterUserProfile | null;
  targetUid: string;
  featureId: AppFeatureId;
  enabled: boolean;
  note?: string;
}): Promise<FeatureGrantRecord> {
  await verifyMasterAdminAuth(params.callerProfile);
  if (!masterDb || !masterAuth?.currentUser) {
    throw new Error('Master Firestore unavailable.');
  }
  const cleanUid = String(params.targetUid || '').trim();
  if (!cleanUid) throw new Error('Invalid target user UID.');
  if (!isKnownFeatureId(params.featureId)) throw new Error('Unknown feature ID.');

  const docPath = `users/${cleanUid}/feature_grants/${params.featureId}`;
  const cleanNote = String(params.note || '').trim().slice(0, 120);
  const prev = getCachedFeatureGrants(cleanUid)[params.featureId];
  try {
    const payload: Record<string, unknown> = {
      enabled: params.enabled,
      grantedBy: masterAuth.currentUser.uid,
      grantedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanNote) payload.note = cleanNote;
    await setDoc(doc(masterDb, 'users', cleanUid, 'feature_grants', params.featureId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }

  const record: FeatureGrantRecord = {
    featureId: params.featureId,
    enabled: params.enabled,
    grantedBy: masterAuth.currentUser.uid,
    grantedAtIso: new Date().toISOString(),
    ...(cleanNote ? { note: cleanNote } : {}),
  };
  const updated = { ...getCachedFeatureGrants(cleanUid), [params.featureId]: record };
  saveCachedFeatureGrants(cleanUid, updated);

  await writeAdminAuditLog({
    callerProfile: params.callerProfile,
    action: params.enabled ? 'feature_grant' : 'feature_revoke',
    target: docPath,
    before: prev ? String(prev.enabled) : 'default',
    after: String(params.enabled),
  });
  return record;
}

export async function clearFeatureGrant(params: {
  callerProfile: MasterUserProfile | null;
  targetUid: string;
  featureId: AppFeatureId;
}): Promise<void> {
  await verifyMasterAdminAuth(params.callerProfile);
  if (!masterDb || !masterAuth?.currentUser) {
    throw new Error('Master Firestore unavailable.');
  }
  const cleanUid = String(params.targetUid || '').trim();
  if (!cleanUid || !isKnownFeatureId(params.featureId)) throw new Error('Invalid target UID or feature ID.');
  const docPath = `users/${cleanUid}/feature_grants/${params.featureId}`;
  const prev = getCachedFeatureGrants(cleanUid)[params.featureId];
  try {
    await deleteDoc(doc(masterDb, 'users', cleanUid, 'feature_grants', params.featureId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
  const updated = { ...getCachedFeatureGrants(cleanUid) };
  delete updated[params.featureId];
  saveCachedFeatureGrants(cleanUid, updated);

  await writeAdminAuditLog({
    callerProfile: params.callerProfile,
    action: 'feature_revoke',
    target: docPath,
    before: prev ? String(prev.enabled) : 'default',
    after: 'default',
  });
}
