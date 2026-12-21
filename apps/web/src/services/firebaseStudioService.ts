// Firebase Studio backend helpers: live document CRUD across collections,
// export/seed, connection monitor, deploy-status writes and rules templates.
// Everything runs against the master Firestore the app already uses
// (masterDb); final authorization is enforced by firestore.rules, these
// client guards are defence-in-depth only.

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { masterDb, verifyMasterAdminAuth, type MasterUserProfile } from './masterFirebase';
import appletConfig from '../../../../firebase-applet-config.json';

export const FIREBASE_PROJECT_ID =
  (appletConfig as { projectId?: string }).projectId || '';

export const STUDIO_COLLECTIONS = [
  'users',
  'custom_roles',
  'app_config',
  'system_config',
  'questions',
  'live_tests',
  'uninstall_requests',
  'crash_reports',
] as const;

export type StudioCollection = (typeof STUDIO_COLLECTIONS)[number];

export interface StudioDocumentRow {
  id: string;
  data: Record<string, unknown>;
}

function requireDb() {
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  return masterDb;
}

function assertStudioCollection(name: string): string {
  const trimmed = String(name || '').trim();
  if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    throw new Error('Invalid collection name.');
  }
  return trimmed;
}

export function serializeStudioData(
  data: Record<string, unknown>
): Record<string, unknown> {
  return JSON.parse(
    JSON.stringify(data, (_key, value) => {
      if (value && typeof value === 'object' && typeof (value as { toDate?: unknown }).toDate === 'function') {
        try {
          return (value as { toDate: () => Date }).toDate().toISOString();
        } catch {
          return value;
        }
      }
      return value;
    })
  ) as Record<string, unknown>;
}

export async function listStudioDocuments(
  collectionName: string,
  maxDocs = 25
): Promise<StudioDocumentRow[]> {
  await verifyMasterAdminAuth();
  const name = assertStudioCollection(collectionName);
  const snap = await getDocs(query(collection(requireDb(), name), limit(maxDocs)));
  return snap.docs.map((d) => ({
    id: d.id,
    data: serializeStudioData(d.data() as Record<string, unknown>),
  }));
}

export async function exportStudioCollection(collectionName: string): Promise<string> {
  await verifyMasterAdminAuth();
  const rows = await listStudioDocuments(collectionName, 200);
  return JSON.stringify(
    rows.map((r) => ({ id: r.id, ...r.data })),
    null,
    2
  );
}

export async function saveStudioDocument(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>
): Promise<void> {
  await verifyMasterAdminAuth();
  const name = assertStudioCollection(collectionName);
  const id = String(docId || '').trim();
  if (!id) throw new Error('Document ID is required.');
  await setDoc(doc(requireDb(), name, id), data, { merge: true });
}

export async function deleteStudioDocument(
  collectionName: string,
  docId: string
): Promise<void> {
  await verifyMasterAdminAuth();
  const name = assertStudioCollection(collectionName);
  await deleteDoc(doc(requireDb(), name, String(docId || '').trim()));
}

/**
 * Batch seed/restore from JSON text: either an array of documents
 * (each optionally carrying its own `id`) or an {id: data} map.
 */
export async function seedStudioCollection(
  collectionName: string,
  jsonText: string
): Promise<number> {
  await verifyMasterAdminAuth();
  const name = assertStudioCollection(collectionName);
  const parsed = JSON.parse(jsonText) as unknown;
  const entries: Array<[string, Record<string, unknown>]> = [];
  if (Array.isArray(parsed)) {
    parsed.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const record = item as Record<string, unknown>;
      const id = typeof record.id === 'string' && record.id ? record.id : `seed_${idx}_${Date.now()}`;
      const { id: _ignored, ...data } = record;
      entries.push([id, data]);
    });
  } else if (parsed && typeof parsed === 'object') {
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (value && typeof value === 'object') {
        entries.push([id, value as Record<string, unknown>]);
      }
    }
  } else {
    throw new Error('Seed JSON must be an array or an id->data map.');
  }
  if (!entries.length) throw new Error('No documents found in seed JSON.');

  const db = requireDb();
  let batch = writeBatch(db);
  let inBatch = 0;
  for (const [id, data] of entries) {
    batch.set(doc(db, name, id), data, { merge: true });
    inBatch += 1;
    if (inBatch >= 400) {
      await batch.commit();
      batch = writeBatch(db);
      inBatch = 0;
    }
  }
  if (inBatch > 0) await batch.commit();
  return entries.length;
}

export interface FirestorePingResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export async function pingFirestore(): Promise<FirestorePingResult> {
  if (!masterDb) return { ok: false, latencyMs: 0, error: 'Firestore not configured' };
  const started = Date.now();
  try {
    await getDoc(doc(masterDb, 'app_config', 'auth_settings'));
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export interface StorageEstimate {
  usageBytes: number;
  quotaBytes: number;
  usagePercent: number;
}

export async function getStorageEstimate(): Promise<StorageEstimate | null> {
  try {
    if (!navigator.storage?.estimate) return null;
    const estimate = await navigator.storage.estimate();
    const usage = estimate.usage || 0;
    const quota = estimate.quota || 0;
    return {
      usageBytes: usage,
      quotaBytes: quota,
      usagePercent: quota > 0 ? Math.round((usage / quota) * 10000) / 100 : 0,
    };
  } catch {
    return null;
  }
}

export function simpleTextHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export interface FirebaseDeployStatusPatch {
  status: string;
  rulesHash: string;
  rulesText?: string;
  command?: string;
}

/** Record deploy intent/result in system_config/firebase_status (admin-only doc). */
export async function updateFirebaseDeployStatus(
  caller: MasterUserProfile | null,
  patch: FirebaseDeployStatusPatch
): Promise<void> {
  const verified = await verifyMasterAdminAuth(caller);
  await setDoc(
    doc(requireDb(), 'system_config', 'firebase_status'),
    {
      ...patch,
      updatedBy: verified.uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

const STRICT_RULES_TEMPLATE = [
  "rules_version = '2';",
  'service cloud.firestore {',
  '  match /databases/{database}/documents {',
  '    match /{document=**} { allow read, write: if false; }',
  '    function isSignedIn() { return request.auth != null; }',
  '    function isVerified() { return isSignedIn() && request.auth.token.email_verified == true; }',
  "    function isAdmin() { return isVerified() && exists(/databases/$(database)/documents/users/$(request.auth.uid)) && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin'; }",
  '    match /app_config/{docId} { allow read: if true; allow write: if isAdmin(); }',
  '    match /system_config/{docId} { allow read, write: if isAdmin(); }',
  '    match /custom_roles/{roleId} { allow read: if isVerified(); allow write: if isAdmin(); }',
  '    match /users/{uid} {',
  '      allow get: if isVerified() && (request.auth.uid == uid || isAdmin());',
  '      allow list: if isAdmin();',
  '      allow create: if isVerified() && request.auth.uid == uid;',
  '      allow update: if isAdmin() || (isVerified() && request.auth.uid == uid);',
  '      allow delete: if false;',
  '      match /security_control/{docId} {',
  '        allow read: if isSignedIn() && (request.auth.uid == uid || isAdmin());',
  "        allow create, update: if isAdmin() || (isSignedIn() && request.auth.uid == uid && request.resource.data.status != 'approved' && request.resource.data.status != 'admin_released');",
  '        allow delete: if isAdmin();',
  '      }',
  '    }',
  '    match /uninstall_requests/{uid} { allow read, create, update: if isSignedIn() && (request.auth.uid == uid || isAdmin()); allow delete: if isAdmin(); }',
  '    match /crash_reports/{reportId} { allow create: if isSignedIn(); allow read, update, delete: if isAdmin(); }',
  '    match /questions/{id} { allow read: if isSignedIn(); allow write: if isAdmin(); }',
  '    match /live_tests/{id} { allow read: if isSignedIn(); allow write: if isAdmin(); }',
  '  }',
  '}',
].join('\n');

const OPEN_RULES_TEMPLATE = [
  "rules_version = '2';",
  'service cloud.firestore {',
  '  match /databases/{database}/documents {',
  '    function isSignedIn() { return request.auth != null; }',
  "    function isAdmin() { return isSignedIn() && exists(/databases/$(database)/documents/users/$(request.auth.uid)) && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin'; }",
  '    match /{document=**} {',
  '      allow read: if isSignedIn();',
  '      allow write: if isAdmin();',
  '    }',
  '  }',
  '}',
].join('\n');

const MAINTENANCE_RULES_TEMPLATE = [
  "rules_version = '2';",
  'service cloud.firestore {',
  '  match /databases/{database}/documents {',
  "    function isAdmin() { return request.auth != null && exists(/databases/$(database)/documents/users/$(request.auth.uid)) && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin'; }",
  '    match /{document=**} { allow read, write: if false; }',
  '    match /app_config/{docId} { allow read: if true; allow write: if isAdmin(); }',
  '    match /system_config/{docId} { allow read, write: if isAdmin(); }',
  '  }',
  '}',
].join('\n');

export const RULES_TEMPLATES: Record<string, string> = {
  strict: STRICT_RULES_TEMPLATE,
  open: OPEN_RULES_TEMPLATE,
  maintenance: MAINTENANCE_RULES_TEMPLATE,
};
