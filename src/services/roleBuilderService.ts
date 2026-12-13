// Dynamic Custom Role Builder + View-As delegation policy.
//
// Custom roles live in Firestore `custom_roles/{roleId}`. Built-in roles
// keep their existing UserRole values; a custom role id assigned to a user
// is stored in `users/{uid}.role` (firestore.rules `isValidRole` also
// accepts any existing custom_roles document id).
//
// View-As delegation policy lives in `app_config/view_as_policy`
// (public read, admin write by rules). Only the Owner (bootstrap admin
// emails) may change which roles Admins/Testers may View As; `owner`
// itself is always owner-only.

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { masterAuth, masterDb, type MasterUserProfile } from './masterFirebase';

export const PERMISSION_KEYS = [
  'canManageUsers',
  'canCreateRoles',
  'canEditQuestions',
  'canLaunchLiveTests',
  'canApproveUninstall',
  'canViewCrashReports',
  'canEditFirebaseRules',
  'canUseViewAsSwitcher',
  'canAccessPaidContent',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];
export type CustomRolePermissions = Record<PermissionKey, boolean>;

export const EMPTY_PERMISSIONS: CustomRolePermissions = {
  canManageUsers: false,
  canCreateRoles: false,
  canEditQuestions: false,
  canLaunchLiveTests: false,
  canApproveUninstall: false,
  canViewCrashReports: false,
  canEditFirebaseRules: false,
  canUseViewAsSwitcher: false,
  canAccessPaidContent: false,
};

export const BUILT_IN_ROLE_PERMISSIONS: Record<string, CustomRolePermissions> = {
  owner: {
    canManageUsers: true,
    canCreateRoles: true,
    canEditQuestions: true,
    canLaunchLiveTests: true,
    canApproveUninstall: true,
    canViewCrashReports: true,
    canEditFirebaseRules: true,
    canUseViewAsSwitcher: true,
    canAccessPaidContent: true,
  },
  admin: {
    canManageUsers: true,
    canCreateRoles: true,
    canEditQuestions: true,
    canLaunchLiveTests: true,
    canApproveUninstall: true,
    canViewCrashReports: true,
    canEditFirebaseRules: false,
    canUseViewAsSwitcher: true,
    canAccessPaidContent: true,
  },
  tutor: {
    ...EMPTY_PERMISSIONS,
    canEditQuestions: true,
    canLaunchLiveTests: true,
  },
  mentor: {
    ...EMPTY_PERMISSIONS,
    canLaunchLiveTests: true,
  },
  tester: {
    ...EMPTY_PERMISSIONS,
    canViewCrashReports: true,
    canUseViewAsSwitcher: true,
  },
  topper: { ...EMPTY_PERMISSIONS },
  student: { ...EMPTY_PERMISSIONS },
};

export interface CustomRoleDoc {
  roleId: string;
  name: string;
  icon: string;
  color: string;
  trackScope: string;
  permissions: CustomRolePermissions;
  createdBy?: string;
  updatedAt?: unknown;
}

export const OWNER_EMAILS = [
  'tanveeralam.lab@gmail.com',
  'tanveer25022@gmail.com',
  'admin.abhyasos@gmail.com',
];

export function isOwnerEmail(email: string | null | undefined): boolean {
  return OWNER_EMAILS.includes(String(email || '').trim().toLowerCase());
}

function requireDb() {
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  return masterDb;
}

function normalizePermissions(
  raw: Record<string, unknown> | undefined
): CustomRolePermissions {
  const out = { ...EMPTY_PERMISSIONS };
  if (raw) {
    for (const key of PERMISSION_KEYS) {
      out[key] = Boolean(raw[key]);
    }
  }
  return out;
}

function normalizeCustomRole(
  id: string,
  data: Record<string, unknown>
): CustomRoleDoc {
  return {
    roleId: id,
    name: String(data.name || id),
    icon: String(data.icon || '🎭'),
    color: String(data.color || '#7C3AED'),
    trackScope: String(data.trackScope || 'All'),
    permissions: normalizePermissions(
      data.permissions as Record<string, unknown> | undefined
    ),
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
    updatedAt: data.updatedAt,
  };
}

export function sanitizeRoleId(name: string): string {
  const slug = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return slug || `custom-${Date.now().toString(36)}`;
}

export async function listCustomRoles(): Promise<CustomRoleDoc[]> {
  if (!masterDb) return [];
  const snap = await getDocs(collection(masterDb, 'custom_roles'));
  return snap.docs.map((d) =>
    normalizeCustomRole(d.id, d.data() as Record<string, unknown>)
  );
}

export function listenCustomRoles(
  callback: (roles: CustomRoleDoc[]) => void
): () => void {
  if (!masterDb || !masterAuth?.currentUser) {
    callback([]);
    return () => undefined;
  }

  let unsubSnap: (() => void) | null = null;
  let onlineHandler: (() => void) | null = null;
  let disposed = false;

  const attach = () => {
    if (disposed || !masterDb || !masterAuth?.currentUser) return;
    unsubSnap = onSnapshot(
      collection(masterDb, 'custom_roles'),
      (snap) => {
        callback(
          snap.docs.map((d) =>
            normalizeCustomRole(d.id, d.data() as Record<string, unknown>)
          )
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

export interface CreateCustomRoleInput {
  name: string;
  icon: string;
  color: string;
  trackScope: string;
  permissions: CustomRolePermissions;
}

export async function createCustomRole(
  caller: MasterUserProfile | null,
  input: CreateCustomRoleInput
): Promise<string> {
  if (!caller || caller.role !== 'admin') {
    throw new Error('Custom roles can only be created by Owner/Admin.');
  }
  const name = String(input.name || '').trim();
  if (!name) throw new Error('Role name is required.');
  const roleId = sanitizeRoleId(name);
  await setDoc(
    doc(requireDb(), 'custom_roles', roleId),
    {
      name,
      icon: String(input.icon || '🎭'),
      color: String(input.color || '#7C3AED'),
      trackScope: String(input.trackScope || 'All'),
      permissions: input.permissions,
      createdBy: caller.uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  return roleId;
}

export async function deleteCustomRole(
  caller: MasterUserProfile | null,
  roleId: string
): Promise<void> {
  if (!caller || caller.role !== 'admin') {
    throw new Error('Custom roles can only be deleted by Owner/Admin.');
  }
  await deleteDoc(doc(requireDb(), 'custom_roles', roleId));
}

/**
 * Assign a built-in or custom role to a user. Only the `role` field is
 * touched (plus updatedAt) so it fits the Tier-1 admin update rule;
 * custom ids pass `isValidRole` via the custom_roles existence check.
 */
export async function assignRoleToUser(
  caller: MasterUserProfile | null,
  uid: string,
  roleId: string
): Promise<void> {
  if (!caller || caller.role !== 'admin') {
    throw new Error('Role assignment is admin-only.');
  }
  const targetUid = String(uid || '').trim();
  const role = String(roleId || '').trim();
  if (!targetUid || !role) throw new Error('UID and role are required.');
  await updateDoc(doc(requireDb(), 'users', targetUid), {
    role,
    updatedAt: serverTimestamp(),
  });
}

// --- View-As delegation policy (app_config/view_as_policy) ---
export interface ViewAsPolicy {
  ownerOnlyRoles: string[];
  adminAllowedViewAs: string[];
  testerAllowedViewAs: string[];
}

export const DEFAULT_VIEW_AS_POLICY: ViewAsPolicy = {
  ownerOnlyRoles: ['owner'],
  adminAllowedViewAs: ['admin', 'tutor', 'mentor', 'tester', 'student', 'topper'],
  testerAllowedViewAs: ['admin', 'tutor', 'mentor', 'tester', 'student', 'topper'],
};

function normalizePolicy(data: Record<string, unknown> | null): ViewAsPolicy {
  if (!data) return { ...DEFAULT_VIEW_AS_POLICY };
  const toList = (value: unknown, fallback: string[]): string[] =>
    Array.isArray(value)
      ? value.map((v) => String(v)).filter(Boolean)
      : [...fallback];
  return {
    ownerOnlyRoles: toList(data.ownerOnlyRoles, DEFAULT_VIEW_AS_POLICY.ownerOnlyRoles),
    adminAllowedViewAs: toList(
      data.adminAllowedViewAs,
      DEFAULT_VIEW_AS_POLICY.adminAllowedViewAs
    ),
    testerAllowedViewAs: toList(
      data.testerAllowedViewAs,
      DEFAULT_VIEW_AS_POLICY.testerAllowedViewAs
    ),
  };
}

export async function loadViewAsPolicy(): Promise<ViewAsPolicy> {
  if (!masterDb) return { ...DEFAULT_VIEW_AS_POLICY };
  try {
    const snap = await getDoc(doc(masterDb, 'app_config', 'view_as_policy'));
    return normalizePolicy(
      snap.exists() ? (snap.data() as Record<string, unknown>) : null
    );
  } catch {
    return { ...DEFAULT_VIEW_AS_POLICY };
  }
}

export function listenViewAsPolicy(
  callback: (policy: ViewAsPolicy) => void
): () => void {
  if (!masterDb) {
    callback({ ...DEFAULT_VIEW_AS_POLICY });
    return () => undefined;
  }
  return onSnapshot(
    doc(masterDb, 'app_config', 'view_as_policy'),
    (snap) => {
      callback(
        normalizePolicy(snap.exists() ? (snap.data() as Record<string, unknown>) : null)
      );
    },
    () => {
      callback({ ...DEFAULT_VIEW_AS_POLICY });
    }
  );
}

export async function saveViewAsPolicy(
  caller: MasterUserProfile | null,
  policy: ViewAsPolicy
): Promise<void> {
  if (!caller || !isOwnerEmail(caller.email)) {
    throw new Error('View-As delegation can only be changed by the Owner.');
  }
  await setDoc(
    doc(requireDb(), 'app_config', 'view_as_policy'),
    {
      ...policy,
      updatedBy: caller.uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
