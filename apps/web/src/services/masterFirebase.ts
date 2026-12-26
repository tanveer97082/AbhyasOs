import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore, FirestoreSettings, Timestamp } from 'firebase/firestore';

import provisionedAppletConfig from '../../../../firebase-applet-config.json';
import type { QuestionReport, TeamRoom } from '@shared/utils/examPackUiShared';

export type UserRole = 'admin' | 'mentor' | 'topper' | 'student' | 'tester' | 'tutor';
export type StorageMode = 'personal_firebase' | 'local_fallback' | 'cloud_sync';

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

export interface CompactTestScoreEntry {
  id: string;
  subject: string;
  score: number;
  total: number;
  pct: number;
  date: string;
}

export interface MasterUserProfile {
  uid: string;
  email: string;
  name: string;
  district: string;
  state: string;
  role: UserRole;
  medium?: string;
  board?: string;
  class?: string;
  examTrack?: string;
  completedChapters?: string[];
  xp?: number;
  streak?: number;
  dailyGoal?: number;
  recentTestScores?: CompactTestScoreEntry[];
  bookmarks?: string[];
  personalFirebaseConfig: PersonalFirebaseConfig | null;
  vaultProjectId?: string | null;
  storageMode: StorageMode;
  diagnosticConsent?: boolean;
  diagnosticConsentUpdatedAt?: string | null;
  guardianConsentAt?: Timestamp | string | null;
  consentMethod?: string | null;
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

/* eslint-disable no-unused-vars -- TS enum members are exported via OperationType */
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}
/* eslint-enable no-unused-vars */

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
  apiKey:
    appletCfg.apiKey ||
    (import.meta.env.VITE_USE_AUTH_EMULATOR === '1' ? 'demo-auth-emulator-api-key' : ''),
  authDomain:
    appletCfg.authDomain ||
    (import.meta.env.VITE_USE_AUTH_EMULATOR === '1' ? 'demo-abhyasos.firebaseapp.com' : ''),
  projectId:
    appletCfg.projectId ||
    (import.meta.env.VITE_USE_AUTH_EMULATOR === '1' ? 'demo-abhyasos' : ''),
  storageBucket: appletCfg.storageBucket || '',
  messagingSenderId: appletCfg.messagingSenderId || '',
  appId:
    appletCfg.appId ||
    (import.meta.env.VITE_USE_AUTH_EMULATOR === '1' ? '1:1234567890:web:emulator' : ''),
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
  if (import.meta.env.VITE_USE_AUTH_EMULATOR === '1') return true;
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

export let masterApp: FirebaseApp | null = null;
export let masterAuth: Auth | null = null;
export let masterDb: Firestore | null = null;

// Firebase SDK bindings, assigned by the lazy loaders on first use.
// Module-scope `let`s keep every existing call site unchanged while the SDK
// itself stays out of the entry chunk (no static firebase/* imports above).
type FirebaseAppSdk = typeof import('firebase/app');
type FirebaseAppCheckSdk = typeof import('firebase/app-check');
type FirebaseAuthSdk = typeof import('firebase/auth');
type FirebaseFirestoreSdk = typeof import('firebase/firestore');
let initializeApp!: FirebaseAppSdk['initializeApp'];
let getApps!: FirebaseAppSdk['getApps'];
let getApp!: FirebaseAppSdk['getApp'];
let initializeAppCheck!: FirebaseAppCheckSdk['initializeAppCheck'];
let ReCaptchaV3Provider!: FirebaseAppCheckSdk['ReCaptchaV3Provider'];
let getAuth!: FirebaseAuthSdk['getAuth'];
let initializeAuth!: FirebaseAuthSdk['initializeAuth'];
let indexedDBLocalPersistence!: FirebaseAuthSdk['indexedDBLocalPersistence'];
let browserLocalPersistence!: FirebaseAuthSdk['browserLocalPersistence'];
let browserPopupRedirectResolver!: FirebaseAuthSdk['browserPopupRedirectResolver'];
let setPersistence!: FirebaseAuthSdk['setPersistence'];
let GoogleAuthProvider!: FirebaseAuthSdk['GoogleAuthProvider'];
let signInWithPopup!: FirebaseAuthSdk['signInWithPopup'];
let signInWithRedirect!: FirebaseAuthSdk['signInWithRedirect'];
let getRedirectResult!: FirebaseAuthSdk['getRedirectResult'];
let signInWithEmailAndPassword!: FirebaseAuthSdk['signInWithEmailAndPassword'];
let createUserWithEmailAndPassword!: FirebaseAuthSdk['createUserWithEmailAndPassword'];
let sendPasswordResetEmail!: FirebaseAuthSdk['sendPasswordResetEmail'];
let updateProfile!: FirebaseAuthSdk['updateProfile'];
let signOut!: FirebaseAuthSdk['signOut'];
let onAuthStateChanged!: FirebaseAuthSdk['onAuthStateChanged'];
let getFirestore!: FirebaseFirestoreSdk['getFirestore'];
let initializeFirestore!: FirebaseFirestoreSdk['initializeFirestore'];
let persistentLocalCache!: FirebaseFirestoreSdk['persistentLocalCache'];
let persistentMultipleTabManager!: FirebaseFirestoreSdk['persistentMultipleTabManager'];
let memoryLocalCache!: FirebaseFirestoreSdk['memoryLocalCache'];
let doc!: FirebaseFirestoreSdk['doc'];
let getDoc!: FirebaseFirestoreSdk['getDoc'];
let getDocFromServer!: FirebaseFirestoreSdk['getDocFromServer'];
let deleteDoc!: FirebaseFirestoreSdk['deleteDoc'];
let getDocs!: FirebaseFirestoreSdk['getDocs'];
let setDoc!: FirebaseFirestoreSdk['setDoc'];
let updateDoc!: FirebaseFirestoreSdk['updateDoc'];
let serverTimestamp!: FirebaseFirestoreSdk['serverTimestamp'];
let collection!: FirebaseFirestoreSdk['collection'];
let query!: FirebaseFirestoreSdk['query'];
let orderBy!: FirebaseFirestoreSdk['orderBy'];
let firestoreLimit!: FirebaseFirestoreSdk['limit'];
let CACHE_SIZE_UNLIMITED!: FirebaseFirestoreSdk['CACHE_SIZE_UNLIMITED'];

// Auth (app + auth + env-gated app-check) and Firestore load through separate
// cached loaders. Guest/signed-out flows only ever touch Auth; Firestore is
// downloaded and initialized on the first actual database need.
let masterAuthPromise: Promise<boolean> | null = null;
let masterDbPromise: Promise<boolean> | null = null;
let masterAuthSideEffectsRegistered = false;
let masterDbSideEffectsRegistered = false;

async function loadMasterFirebaseAuthOnce(): Promise<boolean> {
  if (!isMasterFirebaseConfigured()) return false;
  const appSdk = await import('firebase/app');
  initializeApp = appSdk.initializeApp;
  getApps = appSdk.getApps;
  getApp = appSdk.getApp;
  const authSdk = await import('firebase/auth');
  getAuth = authSdk.getAuth;
  initializeAuth = authSdk.initializeAuth;
  indexedDBLocalPersistence = authSdk.indexedDBLocalPersistence;
  browserLocalPersistence = authSdk.browserLocalPersistence;
  browserPopupRedirectResolver = authSdk.browserPopupRedirectResolver;
  setPersistence = authSdk.setPersistence;
  GoogleAuthProvider = authSdk.GoogleAuthProvider;
  signInWithPopup = authSdk.signInWithPopup;
  signInWithRedirect = authSdk.signInWithRedirect;
  getRedirectResult = authSdk.getRedirectResult;
  signInWithEmailAndPassword = authSdk.signInWithEmailAndPassword;
  createUserWithEmailAndPassword = authSdk.createUserWithEmailAndPassword;
  sendPasswordResetEmail = authSdk.sendPasswordResetEmail;
  updateProfile = authSdk.updateProfile;
  signOut = authSdk.signOut;
  onAuthStateChanged = authSdk.onAuthStateChanged;

  masterApp = getApps().some((a) => a.name === '[DEFAULT]')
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
      const appCheckSdk = await import('firebase/app-check');
      initializeAppCheck = appCheckSdk.initializeAppCheck;
      ReCaptchaV3Provider = appCheckSdk.ReCaptchaV3Provider;
      initializeAppCheck(masterApp, {
        provider: new ReCaptchaV3Provider(appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
  } catch {
    // App Check is optional until enforcement is enabled in the console;
    // a failed init must never break auth/Firestore startup.
  }
  try {
    masterAuth = initializeAuth(masterApp, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    masterAuth = getAuth(masterApp);
  }
  if (import.meta.env.VITE_USE_AUTH_EMULATOR === '1') {
    authSdk.connectAuthEmulator(masterAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  void setPersistence(masterAuth, indexedDBLocalPersistence).catch(() => {
    if (!masterAuth) return;
    void setPersistence(masterAuth, browserLocalPersistence).catch(() => undefined);
  });

  if (!masterAuthSideEffectsRegistered) {
    masterAuthSideEffectsRegistered = true;
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        const uid = masterAuth?.currentUser?.uid;
        if (uid) void flushLightweightProgressSync(uid);
      });
    }
  }
  return Boolean(masterAuth);
}

async function loadMasterFirebaseDbOnce(): Promise<boolean> {
  // initializeFirestore needs the initialized app, so Auth always loads first.
  if (!(await ensureFirebaseAuth()) || !masterApp) return false;
  const fsSdk = await import('firebase/firestore');
  getFirestore = fsSdk.getFirestore;
  initializeFirestore = fsSdk.initializeFirestore;
  persistentLocalCache = fsSdk.persistentLocalCache;
  persistentMultipleTabManager = fsSdk.persistentMultipleTabManager;
  memoryLocalCache = fsSdk.memoryLocalCache;
  doc = fsSdk.doc;
  getDoc = fsSdk.getDoc;
  getDocFromServer = fsSdk.getDocFromServer;
  deleteDoc = fsSdk.deleteDoc;
  getDocs = fsSdk.getDocs;
  setDoc = fsSdk.setDoc;
  updateDoc = fsSdk.updateDoc;
  serverTimestamp = fsSdk.serverTimestamp;
  collection = fsSdk.collection;
  query = fsSdk.query;
  orderBy = fsSdk.orderBy;
  firestoreLimit = fsSdk.limit;
  CACHE_SIZE_UNLIMITED = fsSdk.CACHE_SIZE_UNLIMITED;

  masterDb = initResilientFirestore(
    masterApp,
    MASTER_FIRESTORE_DATABASE_ID || undefined,
  );

  if (!masterDbSideEffectsRegistered) {
    masterDbSideEffectsRegistered = true;
    if (typeof window !== 'undefined' && masterDb) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        window.addEventListener('online', () => {
          void testConnection();
        }, { once: true });
      } else {
        void testConnection();
      }
    }
  }
  return Boolean(masterDb);
}

/**
 * Lazily loads and initializes Firebase Auth (plus App Check when
 * VITE_RECAPTCHA_SITE_KEY is configured). This is the narrowest loader for the
 * auth listener, sign-in/out, password reset and session-restore paths.
 * Resolves false when Firebase is unconfigured or the load/init fails; callers
 * keep their existing null guards, which then behave exactly like the previous
 * unconfigured case.
 */
export function ensureFirebaseAuth(): Promise<boolean> {
  if (masterAuth) return Promise.resolve(true);
  if (!isMasterFirebaseConfigured()) return Promise.resolve(false);
  if (!masterAuthPromise) {
    masterAuthPromise = loadMasterFirebaseAuthOnce()
      .catch((err) => {
        console.warn('[MasterFirebase] Lazy Auth SDK load/init failed:', err);
        return false;
      })
      .then((ok) => {
        // A transient failure (offline chunk fetch, flaky init) must not
        // disable Auth until reload: clear the memo so the next caller retries.
        if (!ok && masterAuthPromise) masterAuthPromise = null;
        return ok;
      });
  }
  return masterAuthPromise;
}

/**
 * Lazily loads and initializes Firestore (after Auth, which owns the app).
 * Every profile read/write, snapshot listener and progress-sync path uses it,
 * so signed-out/guest flows never download or evaluate the Firestore SDK.
 */
export function ensureFirebaseDb(): Promise<boolean> {
  if (import.meta.env.VITE_USE_AUTH_EMULATOR === '1') return Promise.resolve(false);
  if (masterDb) return Promise.resolve(true);
  if (!isMasterFirebaseConfigured()) return Promise.resolve(false);
  if (!masterDbPromise) {
    masterDbPromise = loadMasterFirebaseDbOnce()
      .catch((err) => {
        console.warn('[MasterFirebase] Lazy Firestore SDK load/init failed:', err);
        return false;
      })
      .then((ok) => {
        // Same retry contract as Auth: failures clear the memo, successes stay.
        if (!ok && masterDbPromise) masterDbPromise = null;
        return ok;
      });
  }
  return masterDbPromise;
}

/**
 * Compatibility helper that loads Auth and Firestore together. Prefer
 * ensureFirebaseAuth()/ensureFirebaseDb() so guest and signed-out flows never
 * pay for Firestore.
 */
export function ensureMasterFirebaseReady(): Promise<boolean> {
  return ensureFirebaseDb();
}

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

export function formatFirestoreErrorForUser(
  err: unknown,
  fallback = 'Cloud operation failed — please retry.',
  lang: 'en' | 'hi' = 'en',
): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  let detail = raw.trim();
  if (detail.startsWith('{')) {
    try {
      const parsed = JSON.parse(detail) as { error?: string; path?: string };
      if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
        detail = parsed.error.trim();
      }
    } catch {
      console.warn('Firestore UI error (unparseable):', raw);
      return fallback;
    }
  }
  const lower = detail.toLowerCase();
  const isHi = lang === 'hi';
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return isHi
      ? 'अनुमति अस्वीकृत — एडमिन साइन-इन और Firestore नियम जांचें।'
      : 'Permission denied — verify admin sign-in and Firestore rules.';
  }
  if (lower.includes('unauthenticated')) {
    return isHi
      ? 'साइन-इन आवश्यक है — कृपया पुनः साइन इन करें।'
      : 'Sign-in required — please sign in again.';
  }
  if (lower.includes('not-found') || lower.includes('not found')) {
    return isHi
      ? 'अनुरोधित क्लाउड रिकॉर्ड नहीं मिला।'
      : 'Requested cloud record was not found.';
  }
  if (lower.includes('failed-precondition') || lower.includes('index')) {
    return isHi
      ? 'प्रीकंडीशन या इंडेक्स जांच विफल — विवरण के लिए कंसोल देखें।'
      : 'Operation precondition/index check failed — check console for details.';
  }
  if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('network')) {
    return isHi
      ? 'नेटवर्क उपलब्ध नहीं — कनेक्शन जांचें और पुनः प्रयास करें।'
      : 'Network unavailable — check your connection and retry.';
  }
  if (lower.includes('deadline-exceeded') || lower.includes('timed out') || lower.includes('timeout')) {
    return isHi
      ? 'अनुरोध का समय समाप्त हो गया — कृपया पुनः प्रयास करें।'
      : 'Request timed out — please try again.';
  }
  if (lower.includes('already-exists')) {
    return isHi
      ? 'यह रिकॉर्ड पहले से मौजूद है।'
      : 'This record already exists.';
  }
  if (detail) {
    console.warn('Firestore UI error detail:', detail);
  }
  return fallback;
}

async function testConnection(): Promise<void> {
  await ensureFirebaseDb();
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

export function isMasterAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return MASTER_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

/**
 * Retrieves the active Firebase ID token from the signed-in Auth user.
 * When `forceRefresh` is true, refreshes claims from Firebase Auth before returning.
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  await ensureFirebaseAuth();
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
  await ensureFirebaseDb();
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

function buildProvider(): InstanceType<FirebaseAuthSdk['GoogleAuthProvider']> {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({
    prompt: 'select_account',
  });
  return provider;
}

export function subscribeMasterAuth(callback: (_user: User | null) => void): () => void {
  if (!isMasterFirebaseConfigured()) {
    callback(null);
    return () => {};
  }
  let cancelled = false;
  let unsub: (() => void) | null = null;
  void ensureFirebaseAuth()
    .then((ready) => {
      if (cancelled) return;
      if (!ready || !masterAuth) {
        callback(null);
        return;
      }
      unsub = onAuthStateChanged(masterAuth, callback);
    })
    .catch(() => {
      if (!cancelled) callback(null);
    });
  return () => {
    cancelled = true;
    if (unsub) unsub();
  };
}

/**
 * Runs `attach` with Firestore only while a user is signed in, and returns the
 * listener's unsubscribe through `detach`. Boot-time listeners use this so a
 * signed-out/guest session never downloads or evaluates the Firestore SDK.
 * `attach` may be async and can return its own unsubscribe function.
 */
export function subscribeSignedInMasterDb(
  attach: (_db: Firestore, _user: User) => void | (() => void) | Promise<void | (() => void)>,
): () => void {
  let cancelled = false;
  let detach: (() => void) | null = null;
  let generation = 0;
  let currentUid = '';
  const runDetach = () => {
    const current = detach;
    detach = null;
    if (current) current();
  };
  const authUnsub = subscribeMasterAuth((user) => {
    if (cancelled) return;
    const uid = user?.uid || '';
    if (uid === currentUid) return;
    currentUid = uid;
    const gen = ++generation;
    runDetach();
    if (!user) return;
    void ensureFirebaseDb()
      .then(async (ready) => {
        if (cancelled || gen !== generation || !ready || !masterDb) return;
        if (masterAuth?.currentUser?.uid !== user.uid) return;
        const result = await attach(masterDb, user);
        if (cancelled || gen !== generation) {
          if (typeof result === 'function') result();
          return;
        }
        detach = typeof result === 'function' ? result : null;
      })
      .catch(() => undefined);
  });
  return () => {
    cancelled = true;
    generation += 1;
    authUnsub();
    runDetach();
  };
}

export async function resolveGoogleRedirectResult(options?: {
  district?: string;
  state?: string;
}): Promise<MasterSignInResult | null> {
  await ensureFirebaseAuth();
  if (!masterAuth) return null;
  try {
    const credResult = await getRedirectResult(masterAuth, browserPopupRedirectResolver);
    if (!credResult || !credResult.user) return null;
    const oauthCred = GoogleAuthProvider.credentialFromResult(credResult);
    const oauthAccessToken = oauthCred?.accessToken || null;
    const user = credResult.user;
    const { profile, createdNew } = await ensureMasterUserProfile(user, {
      district: options?.district,
      state: options?.state,
    });
    return {
      user,
      profile,
      oauthAccessToken,
      hasCloudProvisionScope: false,
      isFirstTimeSetup: createdNew,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    console.warn('[MasterFirebase] getRedirectResult failed:', code || err);
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'This domain (abhyasos.dpdns.org) is not authorized in Firebase Auth. Add it under Firebase Console → Authentication → Settings → Authorized domains.',
      );
    }
    throw err;
  }
}

export async function signInWithGoogleMaster(options?: {
  district?: string;
  state?: string;
  requestByobScopes?: boolean;
}): Promise<MasterSignInResult> {
  await ensureFirebaseAuth();
  if (!masterAuth) {
    throw new Error('Master Firebase is not configured. Check firebase-applet-config.json.');
  }

  let credResult;
  const webView = isAndroidWebViewEnv();

  try {
    if (webView) {
      const webViewErr = new Error('Google sign-in is not supported in an embedded WebView.') as Error & {
        code?: string;
      };
      webViewErr.code = 'auth/operation-not-supported-in-this-environment';
      throw webViewErr;
    }
    await setPersistence(masterAuth, indexedDBLocalPersistence).catch(() =>
      setPersistence(masterAuth!, browserLocalPersistence).catch(() => undefined),
    );
    credResult = await signInWithPopup(masterAuth, buildProvider(), browserPopupRedirectResolver);
  } catch (err) {
    const code =
      (err as { code?: string })?.code ||
      (err instanceof Error && err.message.startsWith('auth/') ? err.message : '');
    if (
      !webView &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/argument-error' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      console.warn(`[MasterFirebase] Popup unavailable (${code}); falling back to signInWithRedirect`);
      try {
        await signInWithRedirect(masterAuth, buildProvider(), browserPopupRedirectResolver);
      } catch {
        throw new Error(
          'Google sign-in popup was blocked and redirect could not start. Please allow popups or use Email/Password sign-in. / Google साइन-इन पॉपअप ब्लॉक है और रीडायरेक्ट शुरू नहीं हो सका। कृपया पॉपअप की अनुमति दें या Email/Password का उपयोग करें।',
        );
      }
      throw new Error('auth/redirect-initiated');
    }
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      throw err;
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'This domain is not authorized for Google sign-in. Please contact the admin or use Email/Password sign-in. / यह डोमेन Google साइन-इन के लिए अधिकृत नहीं है। कृपया एडमिन से संपर्क करें या Email/Password का उपयोग करें।',
      );
    }
    if (code === 'auth/account-exists-with-different-credential') {
      throw new Error(
        'This Google account is already linked to a different sign-in method. Please sign in with that method instead. / यह Google खाता किसी अन्य साइन-इन विधि से जुड़ा है। कृपया उसी विधि से साइन-इन करें।',
      );
    }
    if (code === 'auth/requires-recent-login') {
      throw new Error(
        'Google requires you to re-sign in for security. Please try signing in again. / सुरक्षा कारणों से Google को दोबारा साइन-इन चाहिए। कृपया फिर से प्रयास करें।',
      );
    }
    if (authErrorIsRetryable(code) || webView) {
      throw new Error(
        'Google sign-in is not available in this browser/app environment. Please use Email/Password sign-in or continue offline. / इस ब्राउज़र या ऐप में Google साइन-इन उपलब्ध नहीं है। कृपया Email/Password का उपयोग करें या ऑफ़लाइन जारी रखें।',
      );
    }
    throw err;
  }

  const oauthCred = GoogleAuthProvider.credentialFromResult(credResult);
  const oauthAccessToken = oauthCred?.accessToken || null;
  const user = credResult.user;

  const { profile, createdNew } = await ensureMasterUserProfile(user, {
    district: options?.district,
    state: options?.state,
  });

  return {
    user,
    profile,
    oauthAccessToken,
    hasCloudProvisionScope: false,
    isFirstTimeSetup: createdNew,
  };
}

export async function signInWithEmailMaster(params: {
  email: string;
  password: string;
  district?: string;
  state?: string;
}): Promise<MasterSignInResult> {
  await ensureFirebaseAuth();
  if (!masterAuth) {
    throw new Error('Master Firebase is not configured. Check firebase-applet-config.json.');
  }
  const credResult = await signInWithEmailAndPassword(
    masterAuth,
    params.email.trim(),
    params.password,
  );
  const { profile, createdNew } = await ensureMasterUserProfile(credResult.user, {
    district: params.district,
    state: params.state,
  });
  return {
    user: credResult.user,
    profile,
    oauthAccessToken: null,
    hasCloudProvisionScope: false,
    isFirstTimeSetup: createdNew,
  };
}

export async function signUpWithEmailMaster(params: {
  email: string;
  password: string;
  displayName?: string;
  district?: string;
  state?: string;
}): Promise<MasterSignInResult> {
  await ensureFirebaseAuth();
  if (!masterAuth) {
    throw new Error('Master Firebase is not configured. Check firebase-applet-config.json.');
  }
  const credResult = await createUserWithEmailAndPassword(
    masterAuth,
    params.email.trim(),
    params.password,
  );
  if (params.displayName?.trim()) {
    await updateProfile(credResult.user, {
      displayName: params.displayName.trim().slice(0, 64),
    }).catch(() => undefined);
  }
  const { profile, createdNew } = await ensureMasterUserProfile(credResult.user, {
    district: params.district,
    state: params.state,
  });
  return {
    user: credResult.user,
    profile,
    oauthAccessToken: null,
    hasCloudProvisionScope: false,
    isFirstTimeSetup: createdNew,
  };
}

export async function sendPasswordResetMaster(email: string): Promise<void> {
  await ensureFirebaseAuth();
  if (!masterAuth) {
    throw new Error('Master Firebase Auth is unavailable.');
  }
  await sendPasswordResetEmail(masterAuth, email.trim());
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
  if (import.meta.env.VITE_USE_AUTH_EMULATOR === '1') {
    const cached = getCachedMasterProfile(user.uid);
    const emailLower = (user.email || cached?.email || '').trim().toLowerCase().slice(0, 140);
    const resolvedRole: UserRole =
      user.emailVerified && isMasterAdminEmail(emailLower)
        ? 'admin'
        : cached?.role || 'student';
    const profile: MasterUserProfile = {
      ...buildUnverifiedFallbackProfile(user, defaults),
      role: resolvedRole,
      guardianConsentAt: cached?.guardianConsentAt ?? new Date().toISOString(),
      consentMethod: cached?.consentMethod ?? 'self_attestation_v1',
    };
    cacheMasterProfile(profile);
    return { profile, createdNew: false };
  }
  await ensureFirebaseDb();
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
      medium: typeof d.medium === 'string' ? d.medium : undefined,
      board: typeof d.board === 'string' ? d.board : undefined,
      class: typeof d.class === 'string' ? d.class : undefined,
      examTrack: typeof d.examTrack === 'string' ? d.examTrack : undefined,
      completedChapters: Array.isArray(d.completedChapters) ? (d.completedChapters as string[]) : undefined,
      xp: typeof d.xp === 'number' ? d.xp : undefined,
      streak: typeof d.streak === 'number' ? d.streak : undefined,
      dailyGoal: typeof d.dailyGoal === 'number' ? d.dailyGoal : undefined,
      recentTestScores: Array.isArray(d.recentTestScores) ? (d.recentTestScores as CompactTestScoreEntry[]) : undefined,
      bookmarks: Array.isArray(d.bookmarks) ? (d.bookmarks as string[]) : undefined,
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
      guardianConsentAt: (d.guardianConsentAt as Timestamp | string | null) ?? null,
      consentMethod: typeof d.consentMethod === 'string' ? d.consentMethod : null,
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
    guardianConsentAt: serverTimestamp(),
    consentMethod: 'self_attestation_v1',
    topperStats: {
      avgScore: 0,
      streakDays: 1,
      badgeUnlocked: false,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, newDoc, { merge: true });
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
    guardianConsentAt: new Date().toISOString(),
    consentMethod: 'self_attestation_v1',
    topperStats: { avgScore: 0, streakDays: 1, badgeUnlocked: false },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  markLocalGuardianConsent(user.uid);
  cacheMasterProfile(profile);
  void syncDistrictRosterSummary(profile);
  return { profile, createdNew: true };
}

export async function savePersonalVaultConfigToMaster(
  uid: string,
  config: PersonalFirebaseConfig | null,
  storageMode: StorageMode,
): Promise<void> {
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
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

export interface LightweightProgressPatch {
  name?: string;
  medium?: string;
  board?: string;
  class?: string;
  examTrack?: string;
  completedChapters?: string[];
  xp?: number;
  streak?: number;
  dailyGoal?: number;
  recentTestScores?: CompactTestScoreEntry[];
  bookmarks?: string[];
}

const PROGRESS_QUEUE_KEY_PREFIX = 'abhyasos_progress_sync_queue_v1_';
const progressDebounceTimers = new Map<string, number>();

function readQueuedProgress(uid: string): LightweightProgressPatch | null {
  try {
    const raw = localStorage.getItem(`${PROGRESS_QUEUE_KEY_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LightweightProgressPatch;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeQueuedProgress(uid: string, patch: LightweightProgressPatch | null): void {
  try {
    const key = `${PROGRESS_QUEUE_KEY_PREFIX}${uid}`;
    if (!patch || Object.keys(patch).length === 0) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(patch));
    }
  } catch {
    // ignore storage quota errors
  }
}

function sanitizeProgressPatch(patch: LightweightProgressPatch): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (typeof patch.name === 'string' && patch.name.trim()) out.name = patch.name.trim().slice(0, 64);
  if (typeof patch.medium === 'string' && patch.medium.trim()) out.medium = patch.medium.trim().slice(0, 24);
  if (typeof patch.board === 'string' && patch.board.trim()) out.board = patch.board.trim().slice(0, 32);
  if (typeof patch.class === 'string' && patch.class.trim()) out.class = patch.class.trim().slice(0, 24);
  if (typeof patch.examTrack === 'string' && patch.examTrack.trim()) out.examTrack = patch.examTrack.trim().slice(0, 48);
  if (Array.isArray(patch.completedChapters)) {
    out.completedChapters = patch.completedChapters.slice(0, 500).map((c) => String(c).slice(0, 48));
  }
  if (typeof patch.xp === 'number' && Number.isFinite(patch.xp)) {
    out.xp = Math.max(0, Math.min(10000000, Math.round(patch.xp)));
  }
  if (typeof patch.streak === 'number' && Number.isFinite(patch.streak)) {
    out.streak = Math.max(0, Math.min(3650, Math.round(patch.streak)));
  }
  if (typeof patch.dailyGoal === 'number' && Number.isFinite(patch.dailyGoal)) {
    out.dailyGoal = Math.max(1, Math.min(500, Math.round(patch.dailyGoal)));
  }
  if (Array.isArray(patch.recentTestScores)) {
    out.recentTestScores = patch.recentTestScores.slice(0, 50).map((s) => ({
      id: String(s.id || '').slice(0, 48),
      subject: String(s.subject || '').slice(0, 32),
      score: Number(s.score || 0),
      total: Math.max(1, Number(s.total || 1)),
      pct: Math.max(0, Math.min(100, Math.round(Number(s.pct || 0)))),
      date: String(s.date || '').slice(0, 32),
    }));
  }
  if (Array.isArray(patch.bookmarks)) {
    out.bookmarks = patch.bookmarks.slice(0, 200).map((b) => String(b).slice(0, 80));
  }
  return out;
}

const progressFlushInFlight = new Map<string, Promise<boolean>>();

export async function flushLightweightProgressSync(uid: string): Promise<boolean> {
  await ensureFirebaseDb();
  if (!uid || !masterDb || !masterAuth?.currentUser || masterAuth.currentUser.uid !== uid) {
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  const existingFlush = progressFlushInFlight.get(uid);
  if (existingFlush) return existingFlush;

  const work = (async (): Promise<boolean> => {
    const queued = readQueuedProgress(uid);
    if (!queued) return true;
    const clean = sanitizeProgressPatch(queued);
    if (Object.keys(clean).length === 0) {
      writeQueuedProgress(uid, null);
      return true;
    }
    const sentSnapshot = clean as Record<string, unknown>;
    try {
      await updateDoc(doc(masterDb!, 'users', uid), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
      // Clear only keys that were not modified mid-flight.
      const latest = readQueuedProgress(uid);
      if (latest) {
        const remaining: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(latest)) {
          if (!(k in sentSnapshot) || JSON.stringify(v) !== JSON.stringify(sentSnapshot[k])) {
            remaining[k] = v;
          }
        }
        writeQueuedProgress(uid, Object.keys(remaining).length > 0 ? (remaining as LightweightProgressPatch) : null);
      }
      return true;
    } catch (err) {
      if (!masterAuth?.currentUser?.emailVerified && isPermissionDeniedError(err)) {
        return false;
      }
      console.warn('Lightweight progress sync deferred to offline queue:', err);
      return false;
    }
  })();

  progressFlushInFlight.set(uid, work);
  try {
    return await work;
  } finally {
    progressFlushInFlight.delete(uid);
  }
}

/**
 * Debounced (2s) batch sync for lightweight Identity, Track, and Progress state
 * into central Firestore users/{uid}, backed by a localStorage offline queue.
 * Returns true if durably written to the offline queue.
 */
export function queueLightweightProgressSync(uid: string, patch: LightweightProgressPatch): boolean {
  if (!uid) return false;
  const existing = readQueuedProgress(uid) || {};
  const merged: LightweightProgressPatch = { ...existing, ...patch };
  try {
    writeQueuedProgress(uid, merged);
  } catch {
    return false;
  }

  const prevTimer = progressDebounceTimers.get(uid);
  if (prevTimer !== undefined) {
    window.clearTimeout(prevTimer);
  }
  const timerId = window.setTimeout(() => {
    progressDebounceTimers.delete(uid);
    void flushLightweightProgressSync(uid);
  }, 2000);
  progressDebounceTimers.set(uid, timerId);
  return true;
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
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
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
  await ensureFirebaseAuth();
  if (!masterAuth) return;
  await signOut(masterAuth);
}


// ==================== TEAM TEST ROOMS (online mode) ====================
// Room doc id IS the short code (e.g. "12N-7K2P9X"). Rules: signed-in users
// only; code itself is the capability, rooms expire after 24h (checked in app).

export async function createExamRoom(room: TeamRoom): Promise<boolean> {
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
  if (!masterDb || !masterAuth?.currentUser) return [];
  try {
    const q = query(collection(masterDb, 'question_reports'), orderBy('ts', 'desc'), firestoreLimit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawStatus = data.status;
      const status: QuestionReport['status'] =
        rawStatus === 'reviewing' || rawStatus === 'resolved' || rawStatus === 'dismissed' ? rawStatus : 'open';
      return { id: d.id, ...data, status } as QuestionReport;
    });
  } catch (err) {
    console.warn('fetchQuestionReports failed:', err);
    return [];
  }
}

export async function updateQuestionReportStatus(
  reportId: string,
  status: NonNullable<QuestionReport['status']>,
  adminNote?: string,
): Promise<boolean> {
  await ensureFirebaseDb();
  if (!masterDb || !masterAuth?.currentUser || !reportId) return false;
  try {
    const payload: Record<string, unknown> = { status };
    if (typeof adminNote === 'string') payload.adminNote = adminNote.trim().slice(0, 500);
    await updateDoc(doc(masterDb, 'question_reports', reportId), payload);
    return true;
  } catch (err) {
    console.warn('updateQuestionReportStatus failed:', err);
    return false;
  }
}

export async function deleteQuestionReport(reportId: string): Promise<boolean> {
  await ensureFirebaseDb();
  if (!masterDb || !masterAuth?.currentUser || !reportId) return false;
  try {
    await deleteDoc(doc(masterDb, 'question_reports', reportId));
    return true;
  } catch (err) {
    console.warn('deleteQuestionReport failed:', err);
    return false;
  }
}


export async function fetchExamRooms(maxCount = 30): Promise<TeamRoom[]> {
  await ensureFirebaseDb();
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
  await ensureFirebaseDb();
  if (!masterDb || !masterAuth?.currentUser) return false;
  try {
    await deleteDoc(doc(masterDb, 'exam_rooms', code));
    return true;
  } catch (err) {
    console.warn('deleteExamRoom failed:', err);
    return false;
  }
}

const GUARDIAN_CONSENT_KEY_PREFIX = 'abhyasos.guardianConsent.v1.';

export function hasLocalGuardianConsent(uid?: string): boolean {
  if (!uid || typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(`${GUARDIAN_CONSENT_KEY_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markLocalGuardianConsent(uid?: string): void {
  if (!uid || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${GUARDIAN_CONSENT_KEY_PREFIX}${uid}`, '1');
  } catch {
    // storage unavailable
  }
}

export async function recordGuardianConsentOnProfile(uid: string): Promise<void> {
  await ensureFirebaseDb();
  markLocalGuardianConsent(uid);
  if (!masterDb || !masterAuth?.currentUser || masterAuth.currentUser.uid !== uid) return;
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(masterDb, 'users', uid), {
      guardianConsentAt: serverTimestamp(),
      consentMethod: 'self_attestation_v1',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
}

export interface DataDeletionRequestDoc {
  uid: string;
  email?: string;
  name?: string;
  reason?: string;
  status: 'requested' | 'processing' | 'completed' | 'rejected';
  requestedAt?: unknown;
  processedAt?: unknown;
  processedBy?: string;
  note?: string;
}

export async function fetchOwnDataDeletionRequest(
  uid: string,
): Promise<DataDeletionRequestDoc | null> {
  await ensureFirebaseDb();
  if (!masterDb || !masterAuth?.currentUser || masterAuth.currentUser.uid !== uid) return null;
  try {
    const snap = await getDoc(doc(masterDb, 'data_deletion_requests', uid));
    if (!snap.exists()) return null;
    return snap.data() as DataDeletionRequestDoc;
  } catch (err) {
    console.warn('fetchOwnDataDeletionRequest failed:', err);
    return null;
  }
}

export async function submitDataDeletionRequest(params: {
  uid: string;
  email?: string;
  name?: string;
  reason?: string;
}): Promise<DataDeletionRequestDoc> {
  await ensureFirebaseDb();
  if (!masterDb || !masterAuth?.currentUser || masterAuth.currentUser.uid !== params.uid) {
    throw new Error('Sign in required before requesting account deletion.');
  }
  const path = `data_deletion_requests/${params.uid}`;
  const payload = {
    uid: params.uid,
    email: String(params.email || '').trim().slice(0, 140),
    name: String(params.name || '').trim().slice(0, 64),
    reason: String(params.reason || 'User requested in-app account & cloud data deletion').trim().slice(0, 300),
    status: 'requested' as const,
    requestedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(masterDb, 'data_deletion_requests', params.uid), payload);
    return {
      ...payload,
      requestedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
