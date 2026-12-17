// Real-time uninstall-protection cloud state.
//
// Documents:
//  - `users/{uid}/security_control/uninstall_lock` — the student's own live
//    lock state (student listens with onSnapshot).
//  - `uninstall_requests/{uid}` — the admin queue (same status mirrored).
//
// Status flow: requested -> approved | disapproved | admin_released.
// The admin writes the status; the student's listener reacts instantly by
// releasing the native Device Admin (when approved/released) and showing
// the popup. Firestore rules restrict writes: students may only set
// `requested` on their own docs, admins may set any status.

import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { masterAuth, masterDb, verifyMasterAdminAuth, type MasterUserProfile } from './masterFirebase';

export type UninstallLockStatus =
  | 'none'
  | 'requested'
  | 'approved'
  | 'disapproved'
  | 'admin_released';

export interface UninstallLockDoc {
  status?: UninstallLockStatus | string;
  adminMessage?: string;
  reason?: string;
  studentName?: string;
  email?: string;
  examTrack?: string;
  progressPercent?: number;
  targetDate?: string;
  requestedAt?: unknown;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface UninstallRequestRecord extends UninstallLockDoc {
  uid: string;
}

function requireDb() {
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  return masterDb;
}

function lockRef(uid: string) {
  return doc(requireDb(), 'users', uid, 'security_control', 'uninstall_lock');
}

function requestRef(uid: string) {
  return doc(requireDb(), 'uninstall_requests', uid);
}

export interface UninstallRequestPayload {
  studentName: string;
  email: string;
  examTrack: string;
  progressPercent: number;
  targetDate: string;
  reason: string;
}

/** Student submits an uninstall approval request into the admin queue. */
export async function submitUninstallRequest(
  uid: string,
  payload: UninstallRequestPayload
): Promise<void> {
  const data = {
    ...payload,
    uid,
    status: 'requested' as UninstallLockStatus,
    requestedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(lockRef(uid), data, { merge: true });
  await setDoc(requestRef(uid), data, { merge: true });
}

/**
 * Student-side realtime listener on the own lock doc.
 * Returns the unsubscribe function.
 */
export function listenOwnUninstallLock(
  uid: string,
  callback: (_lock: UninstallLockDoc | null) => void
): () => void {
  if (!masterDb || !masterAuth?.currentUser) return () => undefined;

  let unsubSnap: (() => void) | null = null;
  let onlineHandler: (() => void) | null = null;
  let disposed = false;

  const attach = () => {
    if (disposed || !masterDb || !masterAuth?.currentUser) return;
    unsubSnap = onSnapshot(
      lockRef(uid),
      (snap) => {
        callback(snap.exists() ? (snap.data() as UninstallLockDoc) : null);
      },
      () => {
        callback(null);
      }
    );
  };

  if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && navigator.onLine === false) {
    onlineHandler = () => {
      onlineHandler = null;
      attach();
    };
    window.addEventListener('online', onlineHandler, { once: true });
  } else {
    attach();
  }

  return () => {
    disposed = true;
    if (onlineHandler && typeof window !== 'undefined') {
      window.removeEventListener('online', onlineHandler);
    }
    if (unsubSnap) unsubSnap();
  };
}

/**
 * Admin-side realtime queue listener over `uninstall_requests`.
 * Returns the unsubscribe function.
 */
export function listenUninstallRequestsQueue(
  callback: (_rows: UninstallRequestRecord[]) => void
): () => void {
  if (!masterDb || !masterAuth?.currentUser) return () => undefined;

  let unsubSnap: (() => void) | null = null;
  let onlineHandler: (() => void) | null = null;
  let disposed = false;

  const attach = () => {
    if (disposed || !masterDb || !masterAuth?.currentUser) return;
    const q = query(collection(masterDb, 'uninstall_requests'), orderBy('updatedAt', 'desc'), limit(50));
    unsubSnap = onSnapshot(
      q,
      (snap) => {
        callback(
          snap.docs.map((d) => ({ uid: d.id, ...(d.data() as UninstallLockDoc) }))
        );
      },
      () => {
        callback([]);
      }
    );
  };

  if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && navigator.onLine === false) {
    onlineHandler = () => {
      onlineHandler = null;
      attach();
    };
    window.addEventListener('online', onlineHandler, { once: true });
  } else {
    attach();
  }

  return () => {
    disposed = true;
    if (onlineHandler && typeof window !== 'undefined') {
      window.removeEventListener('online', onlineHandler);
    }
    if (unsubSnap) unsubSnap();
  };
}

/** Admin sets approved / disapproved / admin_released on both documents. */
export async function setUninstallLockStatusAsAdmin(
  caller: MasterUserProfile | null,
  uid: string,
  status: Exclude<UninstallLockStatus, 'requested' | 'none'>,
  adminMessage = ''
): Promise<void> {
  const verified = await verifyMasterAdminAuth(caller);
  const data = {
    status,
    adminMessage: adminMessage || '',
    updatedBy: verified.uid,
    updatedAt: serverTimestamp(),
  };
  await setDoc(lockRef(uid), data, { merge: true });
  await setDoc(requestRef(uid), data, { merge: true });
}

/** Bulk post-exam release: set `admin_released` for every given UID. */
export async function bulkReleaseUninstallLocksAsAdmin(
  caller: MasterUserProfile | null,
  uids: string[]
): Promise<number> {
  await verifyMasterAdminAuth(caller);
  let released = 0;
  for (const uid of uids) {
    try {
      await setUninstallLockStatusAsAdmin(caller, uid, 'admin_released', 'Target completed — admin released.');
      released += 1;
    } catch {
      // continue with the rest of the batch
    }
  }
  return released;
}
