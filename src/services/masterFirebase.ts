import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  doc,
  getDoc,
  getDocFromServer,
  deleteDoc,
  getDocs,
  setDoc,
  updateDoc,
  serverTimestamp,
  collection,
  query,
  orderBy,
  limit as firestoreLimit,
  CACHE_SIZE_UNLIMITED,
  type Firestore,
  type FirestoreSettings,
  type Timestamp,
} from 'firebase/firestore';
import provisionedAppletConfig from '../../firebase-applet-config.json';
import type { QuestionReport, TeamRoom } from '../utils/examPackUiShared';

export type UserRole = 'admin' | 'mentor' | 'topper' | 'student' | 'tester' | 'tutor';
export type StorageMode = 'personal_firebase' | 'local_fallback';

export interface PersonalFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export interface TopperStats {
  avgScore: number;
  streakDays: number;
  badgeUnlocked: boolean;
}

export interface MasterUserProfile {
  uid: string;
  email: string;
  name: string;
  district: string;
  state: string;
  role: UserRole;
  personalFirebaseConfig: PersonalFirebaseConfig | null;
  vaultProjectId?: string | null;
  storageMode: StorageMode;
  diagnosticConsent?: boolean;
  diagnosticConsentUpdatedAt?: string | null;
  topperStats: TopperStats;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface MasterSignInResult {
  user: User;
  profile: MasterUserProfile;
  oauthAccessToken: string | null;
  hasCloudProvisionScope: boolean;
  isFirstTimeSetup: boolean;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

interface ProvisionedConfigShape {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
  oAuthClientId?: string;
}

const appletCfg = (provisionedAppletConfig || {}) as ProvisionedConfigShape;

export const MASTER_FIREBASE_CONFIG = {
  apiKey: appletCfg.apiKey || '',
  authDomain: appletCfg.authDomain || '',
  projectId: appletCfg.projectId || '',
  storageBucket: appletCfg.storageBucket || '',
  messagingSenderId: appletCfg.messagingSenderId || '',
  appId: appletCfg.appId || '',
};

export const MASTER_FIRESTORE_DATABASE_ID: string = appletCfg.firestoreDatabaseId || '';

export const GOOGLE_OAUTH_CLIENT_ID: string = appletCfg.oAuthClientId || '';

export const MASTER_ADMIN_EMAILS: string[] = [
  'tanveeralam.lab@gmail.com',
  'tanveer25022@gmail.com',
  'admin.abhyasos@gmail.com',
];

export const MASTER_ADMIN_EMAIL: string = MASTER_ADMIN_EMAILS[0] || '';

export function isMasterFirebaseConfigured(): boolean {
  return Boolean(
    MASTER_FIREBASE_CONFIG.apiKey &&
      MASTER_FIREBASE_CONFIG.projectId &&
      MASTER_FIREBASE_CONFIG.appId,
  );
}

export function initResilientFirestore(app: FirebaseApp, databaseId?: string): Firestore {
  const buildLocalCache = () => {
    if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') {
      try {
        return persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
          cacheSizeBytes: CACHE_SIZE_UNLIMITED,
        });
      } catch {
        // Fallback when persistent cache is unsupported (e.g. private browsing)
      }
    }
    return memoryLocalCache();
  };

  const settings: FirestoreSettings = {
    experimentalAutoDetectLongPolling: true,
    localCache: buildLocalCache(),
  };
  try {
    return databaseId
      ? initializeFirestore(app, settings, databaseId)
      : initializeFirestore(app, settings);
  } catch {
    try {
      const fallbackSettings: FirestoreSettings = { experimentalAutoDetectLongPolling: true };
      return databaseId
        ? initializeFirestore(app, fallbackSettings, databaseId)
        : initializeFirestore(app, fallbackSettings);
    } catch {
      return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
    }
  }
}

let masterAppInstance: FirebaseApp | null = null;
let masterAuthInstance: Auth | null = null;
let masterDbInstance: Firestore | null = null;

if (isMasterFirebaseConfigured()) {
  masterAppInstance = getApps().some((a) => a.name === '[DEFAULT]')
    ? getApp('[DEFAULT]')
    : initializeApp(MASTER_FIREBASE_CONFIG);
  // Firebase App Check (web): env-gated and fail-open while console
  // enforcement is OFF. Set VITE_RECAPTCHA_SITE_KEY after registering the
  // reCAPTCHA v3 provider in Firebase Console > App Check. In DEV builds
  // the debug token is auto-enabled so the console-printed token can be
  // whitelisted for local testing. Enforcement is a console toggle per
  // service (Auth first, then Firestore) — never enable it from here.
  try {
    const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const appCheckSiteKey = viteEnv?.VITE_RECAPTCHA_SITE_KEY;
    if (typeof window !== 'undefined' && appCheckSiteKey) {
      if (viteEnv?.DEV) {
        (window as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      }
      initializeAppCheck(masterAppInstance, {
        provider: new ReCaptchaV3Provider(appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
  } catch {
    // App Check is optional until enforcement is enabled in the console;
    // a failed init must never break auth/Firestore startup.
  }
  masterAuthInstance = getAuth(masterAppInstance);
  masterDbInstance = initResilientFirestore(
    masterAppInstance,
    MASTER_FIRESTORE_DATABASE_ID || undefined,
  );
}

export const masterApp = masterAppInstance;
export const masterAuth = masterAuthInstance;
export const masterDb = masterDbInstance;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const user = masterAuth?.currentUser;
  // Redact PII before logging/throwing: emails and full UIDs must not land in
  // console, toasts, or crash reports (SEC-19).
  const rawUid = user?.uid ?? null;
  const safePath = path && rawUid ? path.split(rawUid).join('{uid}') : path;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: rawUid ? `…${rawUid.slice(-4)}` : null,
      email: null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: null,
        })) || [],
    },
    operationType,
    path: safePath,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (!masterDb) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(masterDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore operating in offline-first mode until network reconnects.');
    }
  }
}

if (typeof window !== 'undefined' && masterDb) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    window.addEventListener('online', () => {
      void testConnection();
    }, { once: true });
  } else {
    void testConnection();
  }
}

export function isMasterAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return MASTER_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

/**
 * Retrieves the active Firebase ID token from the signed-in Auth user.
 * When `forceRefresh` is true, refreshes claims from Firebase Auth before returning.
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const user = masterAuth?.currentUser;
  if (!user) return null;
  try {
    const token = await user.getIdToken(forceRefresh);
    return typeof token === 'string' && token.length > 0 ? token : null;
  } catch {
    return null;
  }
}

/**
 * Verifies that the current authenticated Firebase user holds a live, non-expired,
 * email-verified ID token AND is either a verified allowlisted Owner email or holds
 * `role === 'admin'` in Master Firestore `users/{uid}` before any admin mutation/inspection.
 */
export async function verifyMasterAdminAuth(
  caller?: MasterUserProfile | null,
): Promise<{ uid: string; email: string; idToken: string }> {
  if (!masterAuth || !masterDb) {
    throw new Error('Master Firebase is unavailable.');
  }
  const user = masterAuth.currentUser;
  if (!user) {
    throw new Error('Sign in required before running admin actions.');
  }
  if (caller && caller.uid && caller.uid !== user.uid) {
    throw new Error('Active session mismatch — please sign in again.');
  }
  if (!user.emailVerified) {
    try {
      await user.reload();
    } catch {
      // ignore offline reload failure; check below will still reject unverified session
    }
  }
  if (!user.emailVerified) {
    throw new Error('Verified email required before running admin actions.');
  }
  const idToken = await getFirebaseIdToken(true);
  if (!idToken) {
    throw new Error('Could not verify Firebase ID token. Please sign in again.');
  }
  const email = (user.email || '').trim().toLowerCase();
  if (isMasterAdminEmail(email)) {
    return { uid: user.uid, email, idToken };
  }
  const snap = await getDoc(doc(masterDb, 'users', user.uid));
  const liveRole = snap.exists() ? String((snap.data() as Record<string, unknown>).role || '') : '';
  if (liveRole !== 'admin') {
    throw new Error('Admin Dashboard access is restricted strictly to verified role === "admin".');
  }
  return { uid: user.uid, email, idToken };
}

export function isValidPersonalConfig(raw: unknown): raw is PersonalFirebaseConfig {
  if (!raw || typeof raw !== 'object') return false;
  const c = raw as Record<string, unknown>;
  return (
    typeof c.apiKey === 'string' &&
    c.apiKey.trim().length >= 16 &&
    c.apiKey.trim().length <= 128 &&
    typeof c.projectId === 'string' &&
    /^[a-z][a-z0-9-]{4,38}$/.test(c.projectId.trim()) &&
    typeof c.authDomain === 'string' &&
    c.authDomain.trim().length >= 6 &&
    c.authDomain.trim().length <= 140 &&
    typeof c.appId === 'string' &&
    c.appId.trim().length >= 10 &&
    c.appId.trim().length <= 140
  );
}

function sanitizePersonalConfig(raw: PersonalFirebaseConfig | null): PersonalFirebaseConfig | null {
  if (!raw || !isValidPersonalConfig(raw)) return null;
  return {
    apiKey: raw.apiKey.trim().slice(0, 128),
    authDomain: raw.authDomain.trim().slice(0, 140),
    projectId: raw.projectId.trim().slice(0, 64),
    storageBucket: (raw.storageBucket || `${raw.projectId.trim()}.firebasestorage.app`).trim().slice(0, 140),
    messagingSenderId: (raw.messagingSenderId || '').trim().slice(0, 48),
    appId: raw.appId.trim().slice(0, 140),
  };
}

function isAndroidWebViewEnv(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { AndroidBridge?: unknown; NativeBridge?: unknown };
  return Boolean(w.AndroidBridge || w.NativeBridge);
}

function authErrorIsRetryable(code: string): boolean {
  // Transient / environment errors the caller can surface as a clear, actionable
  // message instead of an unhandled rejection.
  return (
    code === 'auth/network-request-failed' ||
    code === 'auth/offline' ||
    code === 'auth/too-many-requests' ||
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/unauthorized-domain'
  );
}

function buildProvider(includeCloudScopes: boolean): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  if (includeCloudScopes) {
    provider.addScope('https://www.googleapis.com/auth/cloud-platform');
    provider.addScope('https://www.googleapis.com/auth/firebase');
  }
  provider.setCustomParameters({
    prompt: 'select_account',
  });
  return provider;
}

export function subscribeMasterAuth(callback: (user: User | null) => void): () => void {
  if (!masterAuth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(masterAuth, callback);
}

export async function signInWithGoogleMaster(options?: {
  district?: string;
  state?: string;
  requestByobScopes?: boolean;
}): Promise<MasterSignInResult> {
  if (!masterAuth || !masterDb) {
    throw new Error('Master Firebase is not configured. Check firebase-applet-config.json.');
  }

  const wantCloudScopes = options?.requestByobScopes !== false;
  let credResult;
  let hasCloudProvisionScope = wantCloudScopes;
  const webView = isAndroidWebViewEnv();

  try {
    if (webView) {
      // signInWithPopup is not supported in an Android WebView. The master session
      // is completed by the native GoogleSignIn bridge (main.ts) outside Firebase JS
      // web auth; surface a clear, actionable error so the caller can fall back to
      // Encrypted Local Vault instead of crashing with an obscure rejection.
      throw new Error('auth/operation-not-supported-in-this-environment');
    }
    credResult = await signInWithPopup(masterAuth, buildProvider(wantCloudScopes));
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    // User cancelled / block — never retry; surface the rejection as-is.
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/popup-blocked'
    ) {
      throw err;
    }
    // OAuth consent / scope failure: retry once with basic profile+email scopes only.
    if (
      wantCloudScopes &&
      !authErrorIsRetryable(code) &&
      code !== 'auth/account-exists-with-different-credential' &&
      code !== 'auth/requires-recent-login'
    ) {
      hasCloudProvisionScope = false;
      credResult = await signInWithPopup(masterAuth, buildProvider(false));
    } else if (code === 'auth/account-exists-with-different-credential') {
      throw new Error(
        'This Google account is already linked to a different sign-in method. Please sign in with that method instead, or contact your admin.',
      );
    } else if (code === 'auth/requires-recent-login') {
      throw new Error(
        'Google requires you to re-sign in for security. Please try signing in again.',
      );
    } else if (authErrorIsRetryable(code) || webView) {
      throw new Error(
        `Google sign-in is not available in this environment (${code || 'unknown'}). You can continue with Encrypted Local Vault.`,
      );
    } else {
      throw err;
    }
  }

  const oauthCred = GoogleAuthProvider.credentialFromResult(credResult);
  const oauthAccessToken = oauthCred?.accessToken || null;
  const user = credResult.user;

  const { profile, createdNew } = await ensureMasterUserProfile(user, {
    district: options?.district,
    state: options?.state,
  });

  const isFirstTimeSetup =
    createdNew ||
    (!profile.personalFirebaseConfig && profile.storageMode !== 'personal_firebase');

  return {
    user,
    profile,
    oauthAccessToken,
    hasCloudProvisionScope: Boolean(hasCloudProvisionScope && oauthAccessToken),
    isFirstTimeSetup,
  };
}

const CACHED_PROFILE_KEY = 'abhyasos.cachedMasterProfile.v1';

/**
 * Last-known master profile cached in localStorage (uid/role/name/district
 * only — never tokens or vault configs) so offline first launches can
 * render the correct role-gated UI instantly while Firestore syncs.
 */
export function getCachedMasterProfile(uid?: string): MasterUserProfile | null {
  try {
    const raw = localStorage.getItem(CACHED_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MasterUserProfile;
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.role !== 'string') {
      return null;
    }
    if (uid && parsed.uid !== uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

function cacheMasterProfile(profile: MasterUserProfile): void {
  try {
    localStorage.setItem(
      CACHED_PROFILE_KEY,
      JSON.stringify({
        uid: profile.uid,
        email: profile.email,
        name: profile.name,
        district: profile.district,
        state: profile.state,
        role: profile.role,
        personalFirebaseConfig: null,
        storageMode: profile.storageMode,
        topperStats: profile.topperStats,
        createdAt: null,
        updatedAt: null,
      })
    );
  } catch {
    // storage unavailable — fresh Firestore profile still loads online
  }
}

function isPermissionDeniedError(err: unknown): boolean {
  const code = String((err as { code?: string })?.code || '').toLowerCase();
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    code === 'permission-denied' ||
    code.endsWith('/permission-denied') ||
    /missing or insufficient permissions/i.test(msg)
  );
}

function buildUnverifiedFallbackProfile(
  user: User,
  defaults?: { district?: string; state?: string },
): MasterUserProfile {
  const cached = getCachedMasterProfile(user.uid);
  const emailLower = (user.email || cached?.email || '').trim().toLowerCase().slice(0, 140);
  const cleanName = (
    cached?.name ||
    user.displayName ||
    emailLower.split('@')[0] ||
    'Student'
  )
    .trim()
    .slice(0, 64);
  return {
    uid: user.uid,
    email: emailLower,
    name: cleanName || 'Student',
    district: (cached?.district || defaults?.district || 'Patna').trim().slice(0, 48),
    state: (cached?.state || defaults?.state || 'Bihar').trim().slice(0, 48),
    role: 'student',
    personalFirebaseConfig: null,
    storageMode: 'local_fallback',
    topperStats: cached?.topperStats || { avgScore: 0, streakDays: 1, badgeUnlocked: false },
    createdAt: cached?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function ensureMasterUserProfile(
  user: User,
  defaults?: { district?: string; state?: string },
): Promise<{ profile: MasterUserProfile; createdNew: boolean }> {
  if (!masterDb) {
    throw new Error('Master Firestore is unavailable.');
  }

  // If the account was created via Email/Password or linked with a password provider,
  // refresh the Auth user & ID token once in case emailVerified has already updated.
  if (!user.emailVerified && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    try {
      await user.reload();
      if (user.emailVerified) {
        await user.getIdToken(true);
      }
    } catch {
      // ignore offline / transient reload errors
    }
  }

  const userPath = `users/${user.uid}`;
  const ref = doc(masterDb, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (err) {
    if (!user.emailVerified && isPermissionDeniedError(err)) {
      const fallback = buildUnverifiedFallbackProfile(user, defaults);
      cacheMasterProfile(fallback);
      return { profile: fallback, createdNew: false };
    }
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const emailLower = (user.email || '').trim().toLowerCase().slice(0, 140);
  const isOwnerAdmin = Boolean(user.emailVerified && isMasterAdminEmail(emailLower));

  if (existingSnap && existingSnap.exists()) {
    const d = existingSnap.data() as Record<string, unknown>;
    const existingRole = (d.role as UserRole) || 'student';
    const resolvedRole: UserRole = isOwnerAdmin ? 'admin' : existingRole;

    // Upgrade owner email to admin once if previously stored as student
    if (isOwnerAdmin && existingRole !== 'admin') {
      try {
        await updateDoc(ref, {
          role: 'admin',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Could not auto-sync owner admin role:', err);
      }
    }

    const rawStats = (d.topperStats || {}) as Partial<TopperStats>;
    const profile: MasterUserProfile = {
      uid: user.uid,
      email: typeof d.email === 'string' ? d.email : emailLower,
      name: typeof d.name === 'string' && d.name.trim() ? d.name : (user.displayName || 'Student').slice(0, 64),
      district: typeof d.district === 'string' && d.district.trim() ? d.district : (defaults?.district || 'Patna').slice(0, 48),
      state: typeof d.state === 'string' && d.state.trim() ? d.state : (defaults?.state || 'Bihar').slice(0, 48),
      role: resolvedRole,
      personalFirebaseConfig: isValidPersonalConfig(d.personalFirebaseConfig)
        ? sanitizePersonalConfig(d.personalFirebaseConfig)
        : null,
      vaultProjectId: isValidPersonalConfig(d.personalFirebaseConfig)
        ? d.personalFirebaseConfig.projectId
        : null,
      storageMode: d.storageMode === 'personal_firebase' && isValidPersonalConfig(d.personalFirebaseConfig)
        ? 'personal_firebase'
        : 'local_fallback',
      diagnosticConsent: d.diagnosticConsent === true,
      diagnosticConsentUpdatedAt:
        typeof d.diagnosticConsentUpdatedAt === 'string' ? d.diagnosticConsentUpdatedAt : null,
      topperStats: {
        avgScore: Math.max(0, Math.min(100, Math.round(Number(rawStats.avgScore || 0)))),
        streakDays: Math.max(1, Math.min(3650, Math.round(Number(rawStats.streakDays || 1)))),
        badgeUnlocked: Boolean(rawStats.badgeUnlocked || resolvedRole === 'topper'),
      },
      createdAt: (d.createdAt as Timestamp | null) ?? null,
      updatedAt: (d.updatedAt as Timestamp | null) ?? null,
    };

    cacheMasterProfile(profile);
    void syncDistrictRosterSummary(profile);
    return { profile, createdNew: false };
  }

  const initialRole: UserRole = isOwnerAdmin ? 'admin' : 'student';
  const cleanName = (user.displayName || emailLower.split('@')[0] || 'Student').trim().slice(0, 64);
  const cleanDistrict = (defaults?.district || 'Patna').trim().slice(0, 48);
  const cleanState = (defaults?.state || 'Bihar').trim().slice(0, 48);

  const newDoc = {
    uid: user.uid,
    email: emailLower,
    name: cleanName,
    district: cleanDistrict,
    state: cleanState,
    role: initialRole,
    personalFirebaseConfig: null,
    storageMode: 'local_fallback' as StorageMode,
    diagnosticConsent: false,
    diagnosticConsentUpdatedAt: null,
    topperStats: {
      avgScore: 0,
      streakDays: 1,
      badgeUnlocked: false,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, newDoc);
  } catch (err) {
    if (!user.emailVerified && isPermissionDeniedError(err)) {
      const fallback = buildUnverifiedFallbackProfile(user, defaults);
      cacheMasterProfile(fallback);
      return { profile: fallback, createdNew: false };
    }
    handleFirestoreError(err, OperationType.CREATE, userPath);
  }

  const profile: MasterUserProfile = {
    uid: user.uid,
    email: emailLower,
    name: cleanName,
    district: cleanDistrict,
    state: cleanState,
    role: initialRole,
    personalFirebaseConfig: null,
    storageMode: 'local_fallback',
    topperStats: { avgScore: 0, streakDays: 1, badgeUnlocked: false },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  cacheMasterProfile(profile);
  void syncDistrictRosterSummary(profile);
  return { profile, createdNew: true };
}

export async function savePersonalVaultConfigToMaster(
  uid: string,
  config: PersonalFirebaseConfig | null,
  storageMode: StorageMode,
): Promise<void> {
  if (!masterDb) return;
  const cleanConfig = storageMode === 'personal_firebase' ? sanitizePersonalConfig(config) : null;
  const finalMode: StorageMode = cleanConfig ? 'personal_firebase' : 'local_fallback';
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(masterDb, 'users', uid), {
      personalFirebaseConfig: cleanConfig,
      storageMode: finalMode,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
  try {
    await updateDoc(doc(masterDb, 'district_roster', uid), {
      storageMode: finalMode,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal if roster doc not created yet
  }
}

export async function saveDiagnosticConsentToMaster(
  uid: string,
  granted: boolean,
): Promise<string> {
  const iso = new Date().toISOString();
  if (!masterDb || !masterAuth?.currentUser || masterAuth.currentUser.uid !== uid) {
    return iso;
  }
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(masterDb, 'users', uid), {
      diagnosticConsent: Boolean(granted),
      diagnosticConsentUpdatedAt: iso,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (!masterAuth.currentUser.emailVerified && isPermissionDeniedError(err)) {
      return iso;
    }
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
  return iso;
}

export async function loadRawPersonalVaultConfigFromMaster(
  uid: string,
): Promise<{
  config: PersonalFirebaseConfig | null;
  diagnosticConsent: boolean;
  email: string;
  name: string;
  district: string;
  storageMode: StorageMode;
}> {
  if (!masterDb) {
    return { config: null, diagnosticConsent: false, email: '', name: 'Student', district: 'Patna', storageMode: 'local_fallback' };
  }
  const snap = await getDoc(doc(masterDb, 'users', uid));
  if (!snap.exists()) {
    return { config: null, diagnosticConsent: false, email: '', name: 'Student', district: 'Patna', storageMode: 'local_fallback' };
  }
  const d = snap.data() as Record<string, unknown>;
  const cfg = isValidPersonalConfig(d.personalFirebaseConfig)
    ? sanitizePersonalConfig(d.personalFirebaseConfig)
    : null;
  return {
    config: cfg,
    diagnosticConsent: d.diagnosticConsent === true,
    email: String(d.email || ''),
    name: String(d.name || 'Student'),
    district: String(d.district || 'Patna'),
    storageMode: d.storageMode === 'personal_firebase' && cfg ? 'personal_firebase' : 'local_fallback',
  };
}

export async function updateMasterUserLocation(
  uid: string,
  name: string,
  district: string,
  state = 'Bihar',
): Promise<void> {
  if (!masterDb) return;
  const cleanName = name.trim().slice(0, 64) || 'Student';
  const cleanDistrict = district.trim().slice(0, 48) || 'Patna';
  const cleanState = state.trim().slice(0, 48) || 'Bihar';
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(masterDb, 'users', uid), {
      name: cleanName,
      district: cleanDistrict,
      state: cleanState,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (!masterAuth?.currentUser?.emailVerified && isPermissionDeniedError(err)) {
      return;
    }
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
  try {
    await updateDoc(doc(masterDb, 'district_roster', uid), {
      name: cleanName,
      district: cleanDistrict,
      state: cleanState,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export interface DualProgressRosterSummary {
  boardPct: number;
  neetPct: number;
  jeePct: number;
  overallPct: number;
  weakest: Array<{ subject: string; chapter: string; acc: number }>;
  updatedAt: string;
}

export async function updateMasterTopperMilestone(
  profile: MasterUserProfile,
  nextStats: TopperStats,
  extras?: { completedChapters?: number; testsCount?: number; notesCount?: number; dualProgress?: DualProgressRosterSummary },
): Promise<boolean> {
  if (!masterDb) return false;
  const sanitized: TopperStats = {
    avgScore: Math.max(0, Math.min(100, Math.round(nextStats.avgScore))),
    streakDays: Math.max(1, Math.min(3650, Math.round(nextStats.streakDays))),
    badgeUnlocked: Boolean(nextStats.badgeUnlocked || profile.role === 'topper'),
  };

  // Skip no-op writes to preserve Master Firestore free-tier quota
  const prev = profile.topperStats;
  const changed =
    prev.avgScore !== sanitized.avgScore ||
    prev.streakDays !== sanitized.streakDays ||
    prev.badgeUnlocked !== sanitized.badgeUnlocked;

  if (changed) {
    const userPath = `users/${profile.uid}`;
    try {
      await updateDoc(doc(masterDb, 'users', profile.uid), {
        topperStats: sanitized,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (!masterAuth?.currentUser?.emailVerified && isPermissionDeniedError(err)) {
        return false;
      }
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  }

  await syncDistrictRosterSummary(
    { ...profile, topperStats: sanitized },
    extras?.completedChapters,
    extras?.testsCount,
    extras?.dualProgress,
  );

  if (profile.role === 'topper' || profile.role === 'admin') {
    await syncTopperShowcaseEntry({ ...profile, topperStats: sanitized }, extras?.notesCount);
  }
  return changed;
}

export async function syncDistrictRosterSummary(
  profile: MasterUserProfile,
  completedChapters = 0,
  testsCount = 0,
  dualProgress?: DualProgressRosterSummary | null,
): Promise<void> {
  if (!masterDb || !masterAuth?.currentUser) return;
  if (masterAuth.currentUser.uid !== profile.uid && !isMasterAdminEmail(masterAuth.currentUser.email)) {
    return;
  }
  const rosterPath = `district_roster/${profile.uid}`;
  try {
    await setDoc(
      doc(masterDb, 'district_roster', profile.uid),
      {
        uid: profile.uid,
        name: profile.name.slice(0, 64),
        district: (profile.district || 'Patna').slice(0, 48),
        state: (profile.state || 'Bihar').slice(0, 48),
        role: profile.role,
        avgScore: Math.max(0, Math.min(100, Math.round(profile.topperStats.avgScore || 0))),
        streakDays: Math.max(1, Math.min(3650, Math.round(profile.topperStats.streakDays || 1))),
        completedChapters: Math.max(0, Math.min(500, Math.round(completedChapters || 0))),
        testsCount: Math.max(0, Math.min(5000, Math.round(testsCount || 0))),
        ...(dualProgress
          ? {
              dualProgress: {
                boardPct: Math.max(0, Math.min(100, Math.round(dualProgress.boardPct || 0))),
                neetPct: Math.max(0, Math.min(100, Math.round(dualProgress.neetPct || 0))),
                jeePct: Math.max(0, Math.min(100, Math.round(dualProgress.jeePct || 0))),
                overallPct: Math.max(0, Math.min(100, Math.round(dualProgress.overallPct || 0))),
                weakest: (dualProgress.weakest || []).slice(0, 3).map((w) => ({
                  subject: String(w.subject || '').slice(0, 24),
                  chapter: String(w.chapter || '').slice(0, 60),
                  acc: Math.max(0, Math.min(100, Math.round(Number(w.acc || 0)))),
                })),
                updatedAt: String(dualProgress.updatedAt || ''),
              },
            }
          : {}),
        storageMode: profile.storageMode,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (err) {
    console.warn(`Roster sync skipped (${rosterPath}):`, err);
  }
}

export async function syncTopperShowcaseEntry(
  profile: MasterUserProfile,
  notesCount?: number,
): Promise<void> {
  if (!masterDb || !masterAuth?.currentUser) return;
  const payload: Record<string, unknown> = {
    uid: profile.uid,
    name: profile.name.slice(0, 64),
    district: (profile.district || 'Patna').slice(0, 48),
    state: (profile.state || 'Bihar').slice(0, 48),
    avgScore: Math.max(0, Math.min(100, Math.round(profile.topperStats.avgScore || 0))),
    streakDays: Math.max(1, Math.min(3650, Math.round(profile.topperStats.streakDays || 1))),
    badgeUnlocked: true,
    // SEC-15: publicNotesConfig REMOVED from topper_showcase schema — showcase stays PII-free.
    // personalFirebaseConfig is readable ONLY by owner/admin (spec invariant #1).
    updatedAt: serverTimestamp(),
  };
  if (typeof notesCount === 'number') {
    payload.notesCount = Math.max(0, Math.min(500, Math.round(notesCount)));
  }
  try {
    await setDoc(doc(masterDb, 'topper_showcase', profile.uid), payload, { merge: true });
  } catch (err) {
    console.warn('Topper showcase sync skipped:', err);
  }
}

export async function signOutMaster(): Promise<void> {
  if (!masterAuth) return;
  await signOut(masterAuth);
}


// ==================== TEAM TEST ROOMS (online mode) ====================
// Room doc id IS the short code (e.g. "12N-7K2P9X"). Rules: signed-in users
// only; code itself is the capability, rooms expire after 24h (checked in app).

export async function createExamRoom(room: TeamRoom): Promise<boolean> {
  if (!masterDb || !masterAuth?.currentUser) return false;
  try {
    await setDoc(doc(masterDb, 'exam_rooms', room.code), { ...room });
    return true;
  } catch (err) {
    console.warn('createExamRoom failed:', err);
    return false;
  }
}

export async function fetchExamRoom(code: string): Promise<TeamRoom | null> {
  if (!masterDb || !masterAuth?.currentUser) return null;
  try {
    const snap = await getDoc(doc(masterDb, 'exam_rooms', code));
    if (!snap.exists()) return null;
    return snap.data() as TeamRoom;
  } catch (err) {
    console.warn('fetchExamRoom failed:', err);
    return null;
  }
}

export async function updateExamRoom(code: string, partial: Partial<TeamRoom>): Promise<boolean> {
  if (!masterDb || !masterAuth?.currentUser) return false;
  try {
    await setDoc(doc(masterDb, 'exam_rooms', code), partial as Record<string, unknown>, { merge: true });
    return true;
  } catch (err) {
    console.warn('updateExamRoom failed:', err);
    return false;
  }
}

export async function submitExamRoomResult(
  code: string,
  uid: string,
  result: { name: string; score: number; correct: number; wrong: number; skipped: number; total: number; timeSec: number },
): Promise<boolean> {
  if (!masterDb || !masterAuth?.currentUser) return false;
  try {
    await updateDoc(doc(masterDb, 'exam_rooms', code), {
      [`members.${uid}.result`]: result,
      [`results.${uid}`]: result,
    });
    return true;
  } catch {
    // Fallback: member entry may not exist yet (dot-path update fails on a
    // missing map key). Merge-write both views; on a missing room doc this
    // is a create and is rejected by rules validation (no stub rooms).
    try {
      await setDoc(doc(masterDb, 'exam_rooms', code), {
        members: { [uid]: { result } },
        results: { [uid]: result },
      }, { merge: true });
      return true;
    } catch (err) {
      console.warn('submitExamRoomResult failed:', err);
      return false;
    }
  }
}

// ==================== QUESTION REPORTS (admin triage) ====================

export async function addQuestionReport(report: QuestionReport): Promise<boolean> {
  if (!masterDb || !masterAuth?.currentUser) return false;
  try {
    await setDoc(doc(masterDb, 'question_reports', report.id), {
      ...report,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('addQuestionReport failed:', err);
    return false;
  }
}

export async function fetchQuestionReports(maxCount = 50): Promise<QuestionReport[]> {
  if (!masterDb || !masterAuth?.currentUser) return [];
  try {
    const q = query(collection(masterDb, 'question_reports'), orderBy('ts', 'desc'), firestoreLimit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as QuestionReport);
  } catch (err) {
    console.warn('fetchQuestionReports failed:', err);
    return [];
  }
}


export async function fetchExamRooms(maxCount = 30): Promise<TeamRoom[]> {
  if (!masterDb || !masterAuth?.currentUser) return [];
  try {
    const q = query(collection(masterDb, 'exam_rooms'), orderBy('createdAt', 'desc'), firestoreLimit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TeamRoom);
  } catch (err) {
    console.warn('fetchExamRooms failed:', err);
    return [];
  }
}

export async function deleteExamRoom(code: string): Promise<boolean> {
  if (!masterDb || !masterAuth?.currentUser) return false;
  try {
    await deleteDoc(doc(masterDb, 'exam_rooms', code));
    return true;
  } catch (err) {
    console.warn('deleteExamRoom failed:', err);
    return false;
  }
}
