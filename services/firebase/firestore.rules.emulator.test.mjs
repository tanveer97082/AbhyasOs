#!/usr/bin/env node
/**
 * SEC-22 — Real execution tests for firestore.rules against the Firestore emulator.
 *
 * These tests load the actual rules file into the emulator via
 * @firebase/rules-unit-testing and issue
 * real allow/deny requests covering the "Dirty Dozen" payloads in security_spec.md
 * plus SEC-15 (showcase PII) and SEC-18 (createdAt) cases.
 *
 * Run:  firebase emulators:exec --only firestore --project demo-abhyasos "npm test"
 *   or: npm test   (with a Firestore emulator already listening on
 *                   $FIRESTORE_EMULATOR_HOST, default 127.0.0.1:8080)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc, setDoc, getDoc, getDocs, deleteDoc, collection, query, where, updateDoc,
  serverTimestamp, Timestamp,
} from 'firebase/firestore';

const root = path.dirname(fileURLToPath(import.meta.url));
const rulesPath = path.join(root, 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

let passed = 0;
let failed = 0;
const failures = [];

async function check(name, promise, shouldPass) {
  try {
    if (shouldPass) await assertSucceeds(promise);
    else await assertFails(promise);
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    failures.push(`${name} — ${err && err.message ? err.message : err}`);
    console.log(`  FAIL  ${name}`);
  }
}

// ---------- Static smoke (NOT verification — real checks are the emulator ones below) ----------
console.log('Static smoke checks (regex presence only):');
const smoke = [
  ['default deny-all present', /match \/\{document=\*\*\}[\s\S]*?allow read, write: if false;/],
  ['users update guards uid+email+createdAt immutability', /incoming\(\)\.uid\s*==\s*existing\(\)\.uid[\s\S]*?incoming\(\)\.email\s*==\s*existing\(\)\.email[\s\S]*?incoming\(\)\.createdAt\s*==\s*existing\(\)\.createdAt/],
  ['showcase schema excludes publicNotesConfig (SEC-15)', /'badgeUnlocked',\s*'notesCount',\s*'publicNotesConfig'/],
];
for (const [name, re] of smoke) {
  const ok = !name.startsWith('showcase schema') ? re.test(rulesText) : !re.test(rulesText);
  if (ok) { passed += 1; console.log(`  PASS  [smoke] ${name}`); }
  else { failed += 1; failures.push(`[smoke] ${name}`); console.log(`  FAIL  [smoke] ${name}`); }
}

// ---------- Emulator environment ----------
const hostPort = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
const testEnv = await initializeTestEnvironment({
  projectId: 'demo-abhyasos',
  firestore: { rules: rulesText, host: hostPort[0], port: Number(hostPort[1] || 8080) },
});

const TS0 = Timestamp.fromMillis(1700000000000);
const TS1 = Timestamp.fromMillis(1700001000000);

const userPayload = (uid, email, role, extra = {}) => ({
  uid, email, name: `User ${uid}`, district: 'Patna', state: 'Bihar', role,
  storageMode: 'personal_firebase',
  topperStats: { avgScore: 10, streakDays: 3, badgeUnlocked: false },
  createdAt: TS0, updatedAt: TS0, ...extra,
});

// Seed base users with rules disabled.
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', 'studentA'), userPayload('studentA', 'a@example.com', 'student'));
  await setDoc(doc(db, 'users', 'studentB'), userPayload('studentB', 'b@example.com', 'student', { district: 'Gaya' }));
  await setDoc(doc(db, 'users', 'topper1'), userPayload('topper1', 'topper@example.com', 'topper', { topperStats: { avgScore: 95, streakDays: 40, badgeUnlocked: true } }));
  await setDoc(doc(db, 'users', 'topper2'), userPayload('topper2', 'topper2@example.com', 'topper'));
  await setDoc(doc(db, 'users', 'mentor1'), userPayload('mentor1', 'mentor@example.com', 'mentor'));
  await setDoc(doc(db, 'users', 'admin1'), userPayload('admin1', 'admin@example.com', 'admin'));
});

const studentA = testEnv.authenticatedContext('studentA', { email: 'a@example.com', email_verified: true });
const studentB = testEnv.authenticatedContext('studentB', { email: 'b@example.com', email_verified: true });
const topper1 = testEnv.authenticatedContext('topper1', { email: 'topper@example.com', email_verified: true });
const topper2 = testEnv.authenticatedContext('topper2', { email: 'topper2@example.com', email_verified: true });
const mentor1 = testEnv.authenticatedContext('mentor1', { email: 'mentor@example.com', email_verified: true });
const admin1 = testEnv.authenticatedContext('admin1', { email: 'admin@example.com', email_verified: true });
const bootstrapAdmin = testEnv.authenticatedContext('boss1', { email: 'tanveeralam.lab@gmail.com', email_verified: true });
const unverifiedAdmin = testEnv.authenticatedContext('evil1', { email: 'tanveeralam.lab@gmail.com', email_verified: false });
const newbie = testEnv.authenticatedContext('newbie1', { email: 'newbie@example.com', email_verified: true });
const unauth = testEnv.unauthenticatedContext();

// ---------- users ----------
console.log('users:');
{
  const db = newbie.firestore();
  const base = {
    uid: 'newbie1', email: 'newbie@example.com', name: 'New Bie', role: 'student',
    storageMode: 'personal_firebase',
    topperStats: { avgScore: 0, streakDays: 0, badgeUnlocked: false },
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  await check('student creates own student doc', setDoc(doc(db, 'users', 'newbie1'), base), true);
  await check('#1 self-admin signup denied', setDoc(doc(db, 'users', 'newbie1'), { ...base, role: 'admin' }), false);
  await check('create with mismatched email denied', setDoc(doc(db, 'users', 'newbie1'), { ...base, email: 'other@example.com' }), false);
  await check('#9 forged past createdAt denied', setDoc(doc(db, 'users', 'newbie1'), { ...base, createdAt: Timestamp.fromMillis(0) }), false);
  await check('bootstrap admin may create own admin doc', setDoc(doc(bootstrapAdmin.firestore(), 'users', 'boss1'), {
    uid: 'boss1', email: 'tanveeralam.lab@gmail.com', name: 'Boss', role: 'admin',
    storageMode: 'personal_firebase',
    topperStats: { avgScore: 0, streakDays: 0, badgeUnlocked: false },
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }), true);
}
{
  const dbA = studentA.firestore();
  await check('owner gets own user doc', getDoc(doc(dbA, 'users', 'studentA')), true);
  await check('#5 cross-user PII read denied', getDoc(doc(dbA, 'users', 'studentB')), false);
  await check('#6 student listing all users denied', getDocs(collection(dbA, 'users')), false);
  await check('admin listing users allowed', getDocs(collection(admin1.firestore(), 'users')), true);
  await check('#4 unverified admin-email spoof list denied', getDocs(collection(unverifiedAdmin.firestore(), 'users')), false);
  await check('unverified admin-email spoof cannot read another user doc', getDoc(doc(unverifiedAdmin.firestore(), 'users', 'studentA')), false);
  await check('unverified email+password user can read own user doc', getDoc(doc(testEnv.authenticatedContext('studentA', { email: 'a@example.com', email_verified: false }).firestore(), 'users', 'studentA')), true);
  await check('unauthenticated get denied', getDoc(doc(unauth.firestore(), 'users', 'studentA')), false);

  const snap = await getDoc(doc(dbA, 'users', 'studentA'));
  const existing = snap.data();
  const withTs = (patch) => ({ ...existing, ...patch, updatedAt: serverTimestamp() });
  await check('owner updates own name', setDoc(doc(dbA, 'users', 'studentA'), withTs({ name: 'Renamed A' })), true);
  await check('#2 owner role escalation denied', setDoc(doc(dbA, 'users', 'studentA'), withTs({ role: 'topper' })), false);
  await check('#7a owner email change denied', setDoc(doc(dbA, 'users', 'studentA'), withTs({ email: 'hijack@example.com' })), false);
  await check('#7b owner uid change denied', setDoc(doc(dbA, 'users', 'studentA'), withTs({ uid: 'studentB' })), false);
  await check('#7c owner createdAt change denied', setDoc(doc(dbA, 'users', 'studentA'), withTs({ createdAt: TS1 })), false);
  await check('#3 shadow field injection denied', setDoc(doc(dbA, 'users', 'studentA'), withTs({ isVerified: true })), false);
}

// ---------- topper_showcase (SEC-15 + badge gate) ----------
console.log('topper_showcase:');
await testEnv.clearFirestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', 'topper1'), userPayload('topper1', 'topper@example.com', 'topper', { topperStats: { avgScore: 95, streakDays: 40, badgeUnlocked: true } }));
  await setDoc(doc(db, 'users', 'topper2'), userPayload('topper2', 'topper2@example.com', 'topper'));
  await setDoc(doc(db, 'users', 'studentA'), userPayload('studentA', 'a@example.com', 'student'));
  await setDoc(doc(db, 'users', 'studentB'), userPayload('studentB', 'b@example.com', 'student'));
  await setDoc(doc(db, 'users', 'admin1'), userPayload('admin1', 'admin@example.com', 'admin'));
  await setDoc(doc(db, 'topper_showcase', 'topper1'), {
    uid: 'topper1', name: 'Topper One', district: 'Patna', state: 'Bihar',
    avgScore: 95, streakDays: 40, badgeUnlocked: true, createdAt: TS0, updatedAt: TS0,
  });
});
{
  const dbB = studentB.firestore();
  // Mirror the real app query (topperService.fetchAllIndiaTopperLeaderboard):
  // where('badgeUnlocked','==',true) + limit(50). List rules must be provable
  // from this constraint — an unfiltered collection list is expected to deny.
  await check('verified user lists PII-free badgeUnlocked showcase (app-style query)', getDocs(query(collection(dbB, 'topper_showcase'), where('badgeUnlocked', '==', true), where('publicNotesConfig', '==', null))), true);
  await check('SEC-15 list without publicNotesConfig==null constraint denied (not provable)', getDocs(query(collection(dbB, 'topper_showcase'), where('badgeUnlocked', '==', true))), false);
  await check('verified user gets PII-free badgeUnlocked showcase', getDoc(doc(dbB, 'topper_showcase', 'topper1')), true);
  await check('#11 plain student cannot create showcase', setDoc(doc(studentA.firestore(), 'topper_showcase', 'studentA'), {
    uid: 'studentA', name: 'Student A', district: 'Patna', state: 'Bihar',
    avgScore: 10, streakDays: 3, badgeUnlocked: true, updatedAt: serverTimestamp(),
  }), false);
  await check('topper creates own showcase (no createdAt yet, SEC-18 optional)', setDoc(doc(topper2.firestore(), 'topper_showcase', 'topper2'), {
    uid: 'topper2', name: 'Topper Two', district: 'Patna', state: 'Bihar',
    avgScore: 88, streakDays: 20, badgeUnlocked: true, updatedAt: serverTimestamp(),
  }), true);
  await check('SEC-15 showcase create WITH publicNotesConfig denied', setDoc(doc(topper2.firestore(), 'topper_showcase', 'topper2'), {
    uid: 'topper2', name: 'Topper Two', district: 'Patna', state: 'Bihar',
    avgScore: 88, streakDays: 20, badgeUnlocked: true,
    publicNotesConfig: { apiKey: 'AIzaSy0123456789abcdef', authDomain: 'x.firebaseapp.com', projectId: 'x-proj', appId: '1:2:web:abc' },
    updatedAt: serverTimestamp(),
  }), false);

  // SEC-18: createdAt preservation on owner update.
  const snap = await getDoc(doc(topper1.firestore(), 'topper_showcase', 'topper1'));
  const existing = snap.data();
  const ref = doc(topper1.firestore(), 'topper_showcase', 'topper1');
  await check('SEC-18 showcase update preserving createdAt allowed', setDoc(ref, { ...existing, streakDays: 41, updatedAt: serverTimestamp() }), true);
  await check('SEC-18 showcase update changing createdAt denied', setDoc(ref, { ...existing, createdAt: TS1, updatedAt: serverTimestamp() }), false);
}
// Legacy + hidden docs (seeded with rules disabled to simulate pre-SEC-15 data).
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'topper_showcase', 'legacy1'), {
    uid: 'legacy1', name: 'Legacy Topper', district: 'Gaya', state: 'Bihar',
    avgScore: 91, streakDays: 30, badgeUnlocked: true,
    publicNotesConfig: { apiKey: 'AIzaSy0123456789abcdef', authDomain: 'x.firebaseapp.com', projectId: 'x-proj', appId: '1:2:web:abc' },
    updatedAt: TS0,
  });
  await setDoc(doc(db, 'topper_showcase', 'hidden1'), {
    uid: 'hidden1', name: 'Hidden', district: 'Patna', state: 'Bihar',
    avgScore: 50, streakDays: 5, badgeUnlocked: false, updatedAt: TS0,
  });
});
{
  const dbB = studentB.firestore();
  await check('SEC-15 legacy doc WITH publicNotesConfig not readable by other verified user', getDoc(doc(dbB, 'topper_showcase', 'legacy1')), false);
  await check('badgeUnlocked=false showcase not readable by other user', getDoc(doc(dbB, 'topper_showcase', 'hidden1')), false);
  await check('admin can read legacy showcase doc', getDoc(doc(admin1.firestore(), 'topper_showcase', 'legacy1')), true);
  // SEC-15 list-leak guard: with legacy docs present, the app-style leaderboard
  // query for a non-admin must either be denied outright or return only
  // PII-free docs — never a doc carrying publicNotesConfig.
  {
    let leaked = false;
    try {
      const snap = await getDocs(query(collection(dbB, 'topper_showcase'), where('badgeUnlocked', '==', true), where('publicNotesConfig', '==', null)));
      leaked = snap.docs.some((d) => 'publicNotesConfig' in d.data());
    } catch { leaked = false; /* whole-query denial is also safe */ }
    if (!leaked) { passed += 1; console.log('  PASS  SEC-15 leaderboard list never leaks publicNotesConfig'); }
    else { failed += 1; failures.push('SEC-15 leaderboard list leaked publicNotesConfig'); console.log('  FAIL  SEC-15 leaderboard list leaked publicNotesConfig'); }
    // Same property for a badgeUnlocked-only query (attacker omits the null constraint):
    let leaked2 = false;
    try {
      const s2 = await getDocs(query(collection(dbB, 'topper_showcase'), where('badgeUnlocked', '==', true)));
      leaked2 = s2.docs.some((d) => 'publicNotesConfig' in d.data());
    } catch { leaked2 = false; /* query denied outright — safe */ }
    if (!leaked2) { passed += 1; console.log('  PASS  SEC-15 badgeUnlocked-only list never leaks publicNotesConfig'); }
    else { failed += 1; failures.push('SEC-15 badgeUnlocked-only list leaked publicNotesConfig'); console.log('  FAIL  SEC-15 badgeUnlocked-only list leaked publicNotesConfig'); }
  }
}

// ---------- district_roster mentor boundary ----------
console.log('district_roster:');
await testEnv.clearFirestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', 'mentor1'), userPayload('mentor1', 'mentor@example.com', 'mentor'));
  await setDoc(doc(db, 'users', 'studentA'), userPayload('studentA', 'a@example.com', 'student'));
  await setDoc(doc(db, 'users', 'studentB'), userPayload('studentB', 'b@example.com', 'student', { district: 'Gaya' }));
  const roster = (uid, district) => ({
    uid, name: `Roster ${uid}`, district, state: 'Bihar', role: 'student',
    avgScore: 50, streakDays: 5, completedChapters: 10, testsCount: 2,
    storageMode: 'personal_firebase', createdAt: TS0, updatedAt: TS0,
  });
  await setDoc(doc(db, 'district_roster', 'studentA'), roster('studentA', 'Patna'));
  await setDoc(doc(db, 'district_roster', 'studentB'), roster('studentB', 'Gaya'));
});
{
  const dbM = mentor1.firestore();
  await check('mentor gets roster in own district (Patna)', getDoc(doc(dbM, 'district_roster', 'studentA')), true);
  await check('#10 mentor get roster in other district (Gaya) denied', getDoc(doc(dbM, 'district_roster', 'studentB')), false);
  await check('mentor lists own-district roster', getDocs(query(collection(dbM, 'district_roster'), where('district', '==', 'Patna'))), true);
  await check('#10 mentor list other-district roster denied', getDocs(query(collection(dbM, 'district_roster'), where('district', '==', 'Gaya'))), false);
  await check('plain student cannot read another student roster', getDoc(doc(studentA.firestore(), 'district_roster', 'studentB')), false);
}

// ---------- community_config admin-only ----------
console.log('community_config:');
await testEnv.clearFirestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', 'studentA'), userPayload('studentA', 'a@example.com', 'student'));
  await setDoc(doc(db, 'users', 'admin1'), userPayload('admin1', 'admin@example.com', 'admin'));
});
{
  const payload = { is_active: true, title: 'Live', createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  await check('#12 student cannot create community_config', setDoc(doc(studentA.firestore(), 'community_config', 'active_live_event'), payload), false);
  await check('admin creates community_config', setDoc(doc(admin1.firestore(), 'community_config', 'active_live_event'), { ...payload, createdAt: TS0 }), true);
  const snap = await getDoc(doc(admin1.firestore(), 'community_config', 'active_live_event'));
  const existing = snap.data();
  await check('admin updates community_config preserving createdAt', setDoc(doc(admin1.firestore(), 'community_config', 'active_live_event'), { ...existing, title: 'Live 2', updatedAt: serverTimestamp() }), true);
  await check('SEC-18 admin changing community createdAt denied', setDoc(doc(admin1.firestore(), 'community_config', 'active_live_event'), { ...existing, createdAt: TS1, updatedAt: serverTimestamp() }), false);
  await check('#12 student cannot delete community_config', deleteDoc(doc(studentA.firestore(), 'community_config', 'active_live_event')), false);
  await check('verified user can get community_config', getDoc(doc(studentA.firestore(), 'community_config', 'active_live_event')), true);
}

// ---------- crash_reports owner-create / admin triage ----------
console.log('crash_reports:');
await testEnv.clearFirestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', 'studentA'), userPayload('studentA', 'a@example.com', 'student'));
  await setDoc(doc(db, 'users', 'admin1'), userPayload('admin1', 'admin@example.com', 'admin'));
});
{
  const report = {
    id: 'report1', uid: 'studentA', userEmail: 'a@example.com', userName: 'Student A',
    message: 'boom', stackTrace: 'trace', userNote: '', screen: 'home',
    appVersion: '1.0', deviceInfo: 'pixel', platform: 'web_mobile', source: 'js_error',
    status: 'open', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  await check('owner creates own crash report', setDoc(doc(studentA.firestore(), 'crash_reports', 'report1'), report), true);
  // Hardened create: own-uid + schema-valid reports only (crashReporterService
  // always sends authUser.uid and the sanitized isValidCrashReport shape);
  // the email field stays free-form for triage context.
  await check('crash report with spoofed uid denied', setDoc(doc(studentA.firestore(), 'crash_reports', 'report2'), { ...report, id: 'report2', uid: 'studentB' }), false);
  await check('crash report with invalid status denied', setDoc(doc(studentA.firestore(), 'crash_reports', 'report4'), { ...report, id: 'report4', status: 'pending' }), false);
  const incompleteReport = { ...report, id: 'report5' };
  delete incompleteReport.stackTrace;
  await check('crash report missing required field denied', setDoc(doc(studentA.firestore(), 'crash_reports', 'report5'), incompleteReport), false);
  await check('own crash report with free-form email field allowed', setDoc(doc(studentA.firestore(), 'crash_reports', 'report3'), { ...report, id: 'report3', userEmail: 'victim@example.com' }), true);
  await check('student cannot read crash reports (admin triage)', getDoc(doc(studentA.firestore(), 'crash_reports', 'report1')), false);
  await check('admin reads crash report', getDoc(doc(admin1.firestore(), 'crash_reports', 'report1')), true);
  const snap = await getDoc(doc(admin1.firestore(), 'crash_reports', 'report1'));
  await check('admin resolves crash report preserving createdAt', setDoc(doc(admin1.firestore(), 'crash_reports', 'report1'), { ...snap.data(), status: 'resolved', updatedAt: serverTimestamp() }), true);
}

// ---------- isAdmin role semantics (super_admin / owner) ----------
// Android requireAdminToken() treats admin / super_admin / owner as admin.
// Firestore isAdmin() must match so super_admin / owner staff can perform
// admin-only writes and are not wrongly denied.
console.log('isAdmin role semantics:');
await testEnv.clearFirestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', 'super1'), userPayload('super1', 'super@example.com', 'super_admin'));
  await setDoc(doc(db, 'users', 'owner1'), userPayload('owner1', 'owner@example.com', 'owner'));
  await setDoc(doc(db, 'users', 'studentA'), userPayload('studentA', 'a@example.com', 'student'));
});
const superAdminCtx = testEnv.authenticatedContext('super1', { email: 'super@example.com', email_verified: true });
const ownerCtx = testEnv.authenticatedContext('owner1', { email: 'owner@example.com', email_verified: true });
const payload = { is_active: true, title: 'Live', createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
{
  const dbSup = superAdminCtx.firestore();
  const dbOwn = ownerCtx.firestore();
  const dbStu = studentA.firestore();
  await check('super_admin can write community_config (admin action)', setDoc(doc(dbSup, 'community_config', 'active_live_event'), { ...payload, createdAt: TS0 }), true);
  await check('owner can write community_config (admin action)', setDoc(doc(dbOwn, 'community_config', 'active_live_event'), { ...payload, createdAt: TS0 }), true);
  await check('student cannot write community_config', setDoc(doc(dbStu, 'community_config', 'active_live_event'), { ...payload, createdAt: TS0 }), false);
  const snap = await getDoc(doc(dbSup, 'users', 'studentA'));
  await check('super_admin can update another user role', setDoc(doc(dbSup, 'users', 'studentA'), { ...snap.data(), role: 'topper', updatedAt: serverTimestamp() }), true);
}

// Restore clean user seed + empty config docs before subsequent suites
await testEnv.clearFirestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', 'studentA'), userPayload('studentA', 'a@example.com', 'student'));
  await setDoc(doc(db, 'users', 'studentB'), userPayload('studentB', 'b@example.com', 'student', { district: 'Gaya' }));
  await setDoc(doc(db, 'users', 'topper1'), userPayload('topper1', 'topper@example.com', 'topper', { topperStats: { avgScore: 95, streakDays: 40, badgeUnlocked: true } }));
  await setDoc(doc(db, 'users', 'topper2'), userPayload('topper2', 'topper2@example.com', 'topper'));
  await setDoc(doc(db, 'users', 'mentor1'), userPayload('mentor1', 'mentor@example.com', 'mentor'));
  await setDoc(doc(db, 'users', 'admin1'), userPayload('admin1', 'admin@example.com', 'admin'));
});

// ---------- default deny ----------
console.log('default deny:');
{
  await check('verified user denied on unknown collection (write)', setDoc(doc(studentA.firestore(), 'secrets', 'foo'), { x: 1 }), false);
  await check('verified user denied on unknown collection (read)', getDoc(doc(studentA.firestore(), 'secrets', 'foo')), false);
}

// ---------- app_config public flag docs ----------
// auth_settings / update_router / view_as_policy hold ONLY public feature
// flags (booleans, store URLs, role lists) and must stay single-doc readable
// before sign-in (onboarding). Secrets live in admin-only system_config.
// Lock that contract: unknown config docs, listing, and non-admin writes denied.
console.log('app_config public flags:');
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', 'admin1'), userPayload('admin1', 'admin@example.com', 'admin'));
  await setDoc(doc(db, 'app_config', 'auth_settings'), {
    emailAuthEnabled: true, googleAuthEnabled: true, whatsappOtpEnabled: false,
    whatsappProvider: 'meta_cloud_api', whatsappPhoneNumberId: '', whatsappTemplateName: 'abhyasos_otp_verify', whatsappWebhookUrl: '',
  });
  await setDoc(doc(db, 'app_config', 'update_router'), { globalOemRouterEnabled: false, stores: {} });
  await setDoc(doc(db, 'app_config', 'view_as_policy'), { ownerOnlyRoles: ['owner'], adminAllowedViewAs: ['admin'], testerAllowedViewAs: ['admin'] });
  await setDoc(doc(db, 'app_config', 'internal_notes'), { note: 'not a public config doc' });
});
{
  await check('unauthenticated get auth_settings allowed (pre-login flags)', getDoc(doc(unauth.firestore(), 'app_config', 'auth_settings')), true);
  await check('unauthenticated get update_router allowed', getDoc(doc(unauth.firestore(), 'app_config', 'update_router')), true);
  await check('unauthenticated get view_as_policy allowed', getDoc(doc(unauth.firestore(), 'app_config', 'view_as_policy')), true);
  await check('unauthenticated get unknown app_config doc denied', getDoc(doc(unauth.firestore(), 'app_config', 'internal_notes')), false);
  await check('unauthenticated list app_config denied', getDocs(collection(unauth.firestore(), 'app_config')), false);
  await check('unauthenticated write auth_settings denied', setDoc(doc(unauth.firestore(), 'app_config', 'auth_settings'), { whatsappOtpEnabled: true }), false);
  await check('non-admin verified write auth_settings denied', setDoc(doc(studentA.firestore(), 'app_config', 'auth_settings'), { whatsappOtpEnabled: true }), false);
  await check('admin write auth_settings allowed', setDoc(doc(admin1.firestore(), 'app_config', 'auth_settings'), { whatsappOtpEnabled: true }), true);
}

// ---------- exam_rooms: host/member/stranger contract ----------
// Mirrors the real client flows: web createExamRoom (setDoc), join +
// host start/finish (setDoc merge partials), submitExamRoomResult
// (updateDoc dot-paths, setDoc-merge fallback), portal bridge
// (SetOptions.merge partials). Students get-by-code only; listing is admin.
console.log('exam_rooms (team test):');
{
  const dbA = studentA.firestore(), dbB = studentB.firestore(), dbAdm = admin1.firestore();
  const roomPayload = (over = {}) => ({
    v: 1, exam: 'NEET', classLevel: '12', subject: 'ALL', level: 'all', count: 45,
    countMode: '45', durationSec: 2700, seed: 12345, maxMembers: 4, hostName: 'Student A',
    hostUid: 'studentA', code: '12N-ABC234', status: 'lobby',
    createdAt: 1700000000000, expiresAt: 1700000000000 + 3600000,
    members: { studentA: { name: 'Student A', classLevel: '12', joinedAt: 1700000000000 } },
    ...over,
  });
  const memberA = { name: 'Student A', classLevel: '12', joinedAt: 1700000000000 };
  const memberB = { name: 'Student B', classLevel: '12', joinedAt: 1700000001000 };

  await check('host creates valid room', setDoc(doc(dbA, 'exam_rooms', '12N-ABC234'), roomPayload()), true);
  await check('create with someone else hostUid denied', setDoc(doc(dbB, 'exam_rooms', '12N-DEF345'), roomPayload({ hostUid: 'studentA', code: '12N-DEF345' })), false);
  await check('create with code field != doc id denied', setDoc(doc(dbA, 'exam_rooms', '12N-GHI456'), roomPayload({ code: '12N-OTHER1' })), false);
  await check('create with >48h expiry denied', setDoc(doc(dbA, 'exam_rooms', '12N-JKL567'), roomPayload({ code: '12N-JKL567', expiresAt: 1700000000000 + 72 * 3600000 })), false);
  await check('create with oversized members map denied', setDoc(doc(dbA, 'exam_rooms', '12N-MNO789'), roomPayload({ code: '12N-MNO789', members: Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`u${i}`, memberA])) })), false);
  await check('participant gets room by code', getDoc(doc(dbB, 'exam_rooms', '12N-ABC234')), true);
  await check('student cannot list all rooms', getDocs(collection(dbB, 'exam_rooms')), false);
  await check('admin lists rooms (Team Rooms tab)', getDocs(collection(dbAdm, 'exam_rooms')), true);
  await check('participant joins (adds own member)', setDoc(doc(dbB, 'exam_rooms', '12N-ABC234'), { members: { studentA: memberA, studentB: memberB } }, { merge: true }), true);
  await check('participant cannot start test (status)', setDoc(doc(dbB, 'exam_rooms', '12N-ABC234'), { status: 'live', startAt: 1700000002000 }, { merge: true }), false);
  await check('participant cannot change seed', setDoc(doc(dbB, 'exam_rooms', '12N-ABC234'), { seed: 999 }, { merge: true }), false);
  await check('participant cannot add fake member', setDoc(doc(dbB, 'exam_rooms', '12N-ABC234'), { members: { studentA: memberA, studentB: memberB, mallory: { name: 'Mallory', joinedAt: 1700000002000 } } }, { merge: true }), false);
  await check('host starts test', setDoc(doc(dbA, 'exam_rooms', '12N-ABC234'), { status: 'live', startAt: 1700000002000 }, { merge: true }), true);
  const result = { name: 'Student B', score: 100, correct: 25, wrong: 5, skipped: 15, total: 45, timeSec: 1200 };
  await check('participant submits own result (dot-path)', updateDoc(doc(dbB, 'exam_rooms', '12N-ABC234'), { 'members.studentB.result': result, 'results.studentB': result }), true);
  await check('participant cannot forge another member result', updateDoc(doc(dbB, 'exam_rooms', '12N-ABC234'), { 'results.studentA': result }), false);
  await check('hostUid immutable for non-host', setDoc(doc(dbB, 'exam_rooms', '12N-ABC234'), { hostUid: 'studentB' }, { merge: true }), false);
  await check('host finishes test', setDoc(doc(dbA, 'exam_rooms', '12N-ABC234'), { status: 'finished' }, { merge: true }), true);
  await check('non-admin cannot delete room', deleteDoc(doc(dbA, 'exam_rooms', '12N-ABC234')), false);
  await check('admin deletes room', deleteDoc(doc(dbAdm, 'exam_rooms', '12N-ABC234')), true);

  // Legacy room (created before hostUid existed): 24h TTL, seed/expiry stay
  // immutable but lifecycle transitions keep working until it expires.
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const legacy = roomPayload({ code: '11J-LEGACY' });
    delete legacy.hostUid;
    await setDoc(doc(db, 'exam_rooms', '11J-LEGACY'), legacy);
  });
  await check('legacy room: lifecycle transition allowed', setDoc(doc(dbB, 'exam_rooms', '11J-LEGACY'), { status: 'live', startAt: 1700000002000 }, { merge: true }), true);
  await check('legacy room: seed tamper denied', setDoc(doc(dbB, 'exam_rooms', '11J-LEGACY'), { seed: 777 }, { merge: true }), false);
  await check('unauthenticated cannot get room', getDoc(doc(unauth.firestore(), 'exam_rooms', '11J-LEGACY')), false);
}

// ---------- question_reports: validated create, admin triage ----------
console.log('question_reports:');
{
  const dbA = studentA.firestore(), dbB = studentB.firestore(), dbAdm = admin1.firestore();
  const rep = (over = {}) => ({
    id: 'qr-1700000000000-123456', ts: 1700000000000, subject: 'Physics', subjectId: 'physics',
    chapter: 'Chapter 1', chapterId: 1, qtype: 'mcq', questionText: 'Which statement is correct?',
    reason: 'wrong-answer', details: 'Option B galat hai kyunki NCERT line ke hisaab se sahi jawab C hai.',
    expectedAnswer: 'C', reporterName: 'Student A', createdAt: serverTimestamp(), ...over,
  });
  await check('signed-in student files valid report', setDoc(doc(dbA, 'question_reports', 'qr-1700000000000-123456'), rep()), true);
  const portalStyle = rep({ id: 'qr-1700000000001-654321' });
  delete portalStyle.createdAt;
  await check('portal-style report without createdAt allowed', setDoc(doc(dbB, 'question_reports', 'qr-1700000000001-654321'), portalStyle), true);
  await check('report with bad reason denied', setDoc(doc(dbA, 'question_reports', 'qr-1700000000002-1'), rep({ id: 'qr-1700000000002-1', reason: 'spam' })), false);
  await check('oversized report details denied', setDoc(doc(dbA, 'question_reports', 'qr-1700000000003-2'), rep({ id: 'qr-1700000000003-2', details: 'x'.repeat(3001) })), false);
  await check('report id mismatch denied', setDoc(doc(dbA, 'question_reports', 'qr-1700000000004-3'), rep({ id: 'qr-other' })), false);
  await check('report with unknown extra field denied', setDoc(doc(dbA, 'question_reports', 'qr-1700000000005-4'), rep({ id: 'qr-1700000000005-4', adminNote: 'pwned' })), false);
  await check('student cannot read reports', getDoc(doc(dbA, 'question_reports', 'qr-1700000000000-123456')), false);
  await check('student cannot list reports', getDocs(collection(dbA, 'question_reports')), false);
  await check('admin reads reports', getDoc(doc(dbAdm, 'question_reports', 'qr-1700000000000-123456')), true);
}

// ---------- leaderboard_config, guest topper_showcase, public_notes ----------
console.log('leaderboard_config & public topper_showcase:');
{
  const dbAnon = unauth.firestore(), dbA = studentA.firestore(), dbAdm = admin1.firestore();
  await check('admin writes leaderboard_config', setDoc(doc(dbAdm, 'app_config', 'leaderboard_config'), { enabled: true, allowGuestView: true, maxEntries: 25 }), true);
  await check('student cannot write leaderboard_config', setDoc(doc(dbA, 'app_config', 'leaderboard_config'), { enabled: false }), false);
  await check('guest reads leaderboard_config', getDoc(doc(dbAnon, 'app_config', 'leaderboard_config')), true);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'topper_showcase', 'topper-guest-1'), {
      uid: 'topper-guest-1', name: 'Guest Topper', district: 'Patna', state: 'Bihar',
      avgScore: 95, streakDays: 14, badgeUnlocked: true, publicNotesConfig: null, notesCount: 0,
      updatedAt: serverTimestamp(),
    });
  });
  await check('guest gets zero-PII topper_showcase', getDoc(doc(dbAnon, 'topper_showcase', 'topper-guest-1')), true);
  await check('guest lists zero-PII topper_showcase', getDocs(query(collection(dbAnon, 'topper_showcase'), where('badgeUnlocked', '==', true), where('publicNotesConfig', '==', null))), true);
}

// ---------- community sync: leaderboard submit->fetch + live-test publish->join->close ----------
console.log('community sync (leaderboard + live-test lifecycle):');
{
  const dbA = studentA.firestore(), dbB = studentB.firestore(), dbAdm = admin1.firestore();
  await check('client A (roster) submits leaderboard score', setDoc(doc(dbA, 'district_roster', 'studentA'), {
    uid: 'studentA', name: 'Student A', district: 'Patna', state: 'Bihar', role: 'student',
    avgScore: 88, streakDays: 5, completedChapters: 12, testsCount: 4, storageMode: 'cloud_sync',
    updatedAt: serverTimestamp(),
  }), true);
  await check('admin publishes topper_showcase row for client A', setDoc(doc(dbAdm, 'topper_showcase', 'studentA'), {
    uid: 'studentA', name: 'Student A', district: 'Patna', state: 'Bihar',
    avgScore: 88, streakDays: 5, badgeUnlocked: true, notesCount: 0, updatedAt: serverTimestamp(),
  }), true);
  await check('client B fetches client A leaderboard row', getDoc(doc(dbB, 'topper_showcase', 'studentA')), true);
  await check('client B queries topper_showcase leaderboard shape', getDocs(query(collection(dbB, 'topper_showcase'), where('badgeUnlocked', '==', true), where('publicNotesConfig', '==', null))), true);
  await check('admin publishes active_live_event', setDoc(doc(dbAdm, 'community_config', 'active_live_event'), {
    id: 'live_test_1', title: 'BSEB Mega Test', subject_id: 'physics', is_active: true, updatedAt: serverTimestamp(),
  }), true);
  await check('student B reads active_live_event', getDoc(doc(dbB, 'community_config', 'active_live_event')), true);
  await check('student B cannot overwrite active_live_event', setDoc(doc(dbB, 'community_config', 'active_live_event'), {
    id: 'live_test_1', is_active: false, updatedAt: serverTimestamp(),
  }), false);
  await check('admin closes active_live_event', setDoc(doc(dbAdm, 'community_config', 'active_live_event'), {
    id: 'live_test_1', title: 'BSEB Mega Test', subject_id: 'physics', is_active: false, updatedAt: serverTimestamp(),
  }), true);
}

// ---------- admin_audit + role-change mirror ----------
console.log('admin_audit + role-change mirror:');
{
  const dbA = studentA.firestore(), dbAdm = admin1.firestore();
  await check('admin creates admin_audit with own actorUid', setDoc(doc(dbAdm, 'admin_audit', 'audit_1'), {
    actorUid: 'admin1', actorEmail: 'admin1@test.com', action: 'role_change',
    target: 'users/studentA', before: 'student', after: 'topper', timestamp: serverTimestamp(),
  }), true);
  await check('admin cannot spoof another actorUid in admin_audit', setDoc(doc(dbAdm, 'admin_audit', 'audit_spoof'), {
    actorUid: 'other_admin', action: 'role_change', target: 'users/studentA', timestamp: serverTimestamp(),
  }), false);
  await check('student cannot create admin_audit', setDoc(doc(dbA, 'admin_audit', 'audit_stu'), {
    actorUid: 'studentA', action: 'role_change', target: 'users/studentA', timestamp: serverTimestamp(),
  }), false);
  await check('student cannot read admin_audit', getDoc(doc(dbA, 'admin_audit', 'audit_1')), false);
  await check('admin reads admin_audit', getDoc(doc(dbAdm, 'admin_audit', 'audit_1')), true);
  await check('admin cannot update admin_audit', updateDoc(doc(dbAdm, 'admin_audit', 'audit_1'), { action: 'tamper' }), false);
  await check('admin cannot delete admin_audit', deleteDoc(doc(dbAdm, 'admin_audit', 'audit_1')), false);

  await check('admin mirrors role change to users, district_roster, topper_showcase', Promise.all([
    updateDoc(doc(dbAdm, 'users', 'studentA'), { role: 'topper', updatedAt: serverTimestamp() }),
    updateDoc(doc(dbAdm, 'district_roster', 'studentA'), { role: 'topper', updatedAt: serverTimestamp() }),
    setDoc(doc(dbAdm, 'topper_showcase', 'studentA'), {
      uid: 'studentA', name: 'Student A', district: 'Patna', state: 'Bihar',
      avgScore: 88, streakDays: 5, badgeUnlocked: true, notesCount: 0, updatedAt: serverTimestamp(),
    }),
  ]), true);
}

// ---------- per-user feature_grants ----------
console.log('per-user feature_grants:');
{
  const dbA = studentA.firestore(), dbB = studentB.firestore(), dbAdm = admin1.firestore();
  await check('admin grants feature_grants doc for studentA', setDoc(doc(dbAdm, 'users', 'studentA', 'feature_grants', 'exam_packs'), {
    enabled: true, grantedBy: 'admin1', grantedAt: serverTimestamp(), note: 'VIP unlock', updatedAt: serverTimestamp(),
  }), true);
  await check('studentA reads own feature_grant', getDoc(doc(dbA, 'users', 'studentA', 'feature_grants', 'exam_packs')), true);
  await check('studentB cannot read studentA feature_grant', getDoc(doc(dbB, 'users', 'studentA', 'feature_grants', 'exam_packs')), false);
  await check('studentA cannot self-grant feature', setDoc(doc(dbA, 'users', 'studentA', 'feature_grants', 'print_export'), {
    enabled: true, grantedBy: 'studentA', grantedAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }), false);
  await check('admin cannot write unknown featureId', setDoc(doc(dbAdm, 'users', 'studentA', 'feature_grants', 'unknown_feat'), {
    enabled: true, grantedBy: 'admin1', grantedAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }), false);
  await check('admin cannot write spoofed grantedBy', setDoc(doc(dbAdm, 'users', 'studentA', 'feature_grants', 'print_export'), {
    enabled: true, grantedBy: 'other_admin', grantedAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }), false);
  await check('admin deletes feature_grant', deleteDoc(doc(dbAdm, 'users', 'studentA', 'feature_grants', 'exam_packs')), true);
}

// ---------- guardian consent + in-app data_deletion_requests ----------
console.log('guardian consent & data_deletion_requests:');
{
  const dbA = studentA.firestore(), dbB = studentB.firestore(), dbAdm = admin1.firestore();
  await check('studentA records guardianConsentAt + self_attestation_v1', updateDoc(doc(dbA, 'users', 'studentA'), {
    guardianConsentAt: serverTimestamp(),
    consentMethod: 'self_attestation_v1',
    updatedAt: serverTimestamp(),
  }), true);
  await check('studentA cannot set bogus consentMethod', updateDoc(doc(dbA, 'users', 'studentA'), {
    consentMethod: 'bogus_method',
    updatedAt: serverTimestamp(),
  }), false);

  await check('studentA cannot create deletion request for studentB', setDoc(doc(dbA, 'data_deletion_requests', 'studentB'), {
    uid: 'studentB', status: 'requested', requestedAt: serverTimestamp(),
  }), false);
  await check('studentA cannot create deletion request with completed status', setDoc(doc(dbA, 'data_deletion_requests', 'studentA'), {
    uid: 'studentA', status: 'completed', requestedAt: serverTimestamp(),
  }), false);
  await check('studentA creates own deletion request', setDoc(doc(dbA, 'data_deletion_requests', 'studentA'), {
    uid: 'studentA', email: 'a@example.com', name: 'Student A', status: 'requested', requestedAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }), true);
  await check('studentA reads own deletion request', getDoc(doc(dbA, 'data_deletion_requests', 'studentA')), true);
  await check('studentB cannot read studentA deletion request', getDoc(doc(dbB, 'data_deletion_requests', 'studentA')), false);
  await check('studentA cannot update own deletion request status', updateDoc(doc(dbA, 'data_deletion_requests', 'studentA'), {
    status: 'completed', processedBy: 'studentA', processedAt: serverTimestamp(),
  }), false);
  await check('admin moves deletion request to processing', updateDoc(doc(dbAdm, 'data_deletion_requests', 'studentA'), {
    status: 'processing', processedBy: 'admin1', processedAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }), true);
  await check('admin deletes users/studentA during deletion processing', deleteDoc(doc(dbAdm, 'users', 'studentA')), true);
  await check('admin completes deletion request', updateDoc(doc(dbAdm, 'data_deletion_requests', 'studentA'), {
    status: 'completed', processedBy: 'admin1', processedAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }), true);
  await check('admin cannot delete data_deletion_requests doc', deleteDoc(doc(dbAdm, 'data_deletion_requests', 'studentA')), false);

  // Round 16: feature_controls allowedThemes + new feature_grants IDs
  await check('admin writes valid allowedThemes on feature_controls', setDoc(doc(dbAdm, 'app_config', 'feature_controls'), {
    version: 1,
    allowedThemes: ['abhyas-dark', 'editorial', 'sepia'],
    scopes: {},
  }), true);
  await check('admin denied unknown theme id in allowedThemes', setDoc(doc(dbAdm, 'app_config', 'feature_controls'), {
    version: 1,
    allowedThemes: ['abhyas-dark', 'bogus_theme'],
    scopes: {},
  }), false);
  await check('studentA denied writing feature_controls', setDoc(doc(dbA, 'app_config', 'feature_controls'), {
    version: 1,
    allowedThemes: ['abhyas-dark'],
    scopes: {},
  }), false);
  for (const newFeatId of ['theme_picker', 'quick_pdf_export', 'ebook_download', 'ocr_tools', 'exam_packs']) {
    await check(`admin grants new feature ${newFeatId}`, setDoc(doc(dbAdm, 'users', 'studentA', 'feature_grants', newFeatId), {
      enabled: false,
      grantedBy: 'admin1',
      grantedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }), true);
  }
}

await testEnv.cleanup();
console.log(`\nFirestore rules emulator tests: ${passed} passed, ${failed} failed`);
if (failures.length) {
  console.log('Failures:');
  for (const f of failures) console.log(`  - ${f}`);
}
process.exit(failed > 0 ? 1 : 0);
