import {
  MASTER_ADMIN_EMAIL,
  MASTER_ADMIN_EMAILS,
  isValidPersonalConfig,
  savePersonalVaultConfigToMaster,
  type PersonalFirebaseConfig,
  type StorageMode,
} from './masterFirebase';
import {
  clearEncryptedByobConfigLocally,
  saveEncryptedByobConfigLocally,
} from './studentVaultService';

export type ProvisioningStageId =
  | 'checking_token'
  | 'creating_project'
  | 'enabling_firebase'
  | 'registering_webapp'
  | 'creating_firestore'
  | 'deploying_rules'
  | 'saving_config'
  | 'completed'
  | 'fallback';

export interface ProvisioningProgressEvent {
  stage: ProvisioningStageId;
  percent: number;
  labelEn: string;
  labelHi: string;
  detail?: string;
}

export interface ProvisioningOutcome {
  ok: boolean;
  storageMode: StorageMode;
  personalFirebaseConfig: PersonalFirebaseConfig | null;
  projectId: string | null;
  reason: string;
  userMessageEn: string;
  userMessageHi: string;
}

const CRM_API = 'https://cloudresourcemanager.googleapis.com/v3';
const FIREBASE_MGMT_API = 'https://firebase.googleapis.com/v1beta1';
const FIRESTORE_ADMIN_API = 'https://firestore.googleapis.com/v1';
const FIREBASE_RULES_API = 'https://firebaserules.googleapis.com/v1';

function buildStudentProjectId(uid: string): string {
  const cleanUid = uid
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10)
    .padEnd(6, '0');
  // GCP project IDs: 6–30 lowercase letters, digits, hyphens; must start with letter
  return `study-vault-${cleanUid}`.slice(0, 28);
}

function escapeRuleString(raw: string): string {
  return raw.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function buildPersonalVaultSecurityRules(studentEmail: string, adminEmail = MASTER_ADMIN_EMAIL): string {
  const safeStudent = escapeRuleString(studentEmail.trim().toLowerCase());
  const adminList = Array.from(
    new Set(
      [...String(adminEmail).split(/[,\s]+/), ...MASTER_ADMIN_EMAILS]
        .map((e) => escapeRuleString(e.trim().toLowerCase()))
        .filter(Boolean)
    )
  );
  const safeAdminList = adminList.map((e) => `'${e}'`).join(', ');
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Default deny — nothing is readable or writable unless a narrower match below explicitly allows it.
    match /{document=**} {
      allow read, write: if false;
    }

    // ==================== GLOBAL HARDENED PRIMITIVES (BYOB personal vault) ====================
    function isVerified() {
      return request.auth != null && request.auth.token.email_verified == true;
    }

    function isVaultOwner() {
      // BYOB vaults are provisioned under the student's own Google account; there is no uid
      // path segment in vault collections, so ownership is email-bound to the provisioned student.
      return isVerified() && request.auth.token.email.lower() == '${safeStudent}';
    }

    function isMasterAdmin() {
      return isVerified() && request.auth.token.email.lower() in [${safeAdminList}];
    }

    function isValidId(id) {
      return id is string && id.size() >= 1 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\\\-]+$');
    }

    function incoming() {
      return request.resource.data;
    }

    function existing() {
      return resource.data;
    }

    // Spec invariant #5 — Temporal integrity:
    //   create: createdAt == request.time AND updatedAt == request.time
    //   update: updatedAt == request.time AND createdAt preserved from existing()
    // Clients MUST write these fields as server timestamps.
    function temporalCreateOk(data) {
      return data.createdAt == request.time && data.updatedAt == request.time;
    }

    // Preserve createdAt on update. The !('createdAt' in existing()) guard mirrors the
    // master rules: docs written BEFORE vault hardening carry no createdAt, so a single
    // healing write may set it to request.time. It is NOT a backdoor — shadow-field
    // injection is still blocked by keys().hasOnly, and every existing doc keeps its
    // original createdAt forever after.
    function temporalUpdateOk(data) {
      return (!('createdAt' in existing()) || data.createdAt == existing().createdAt) && data.updatedAt == request.time;
    }

    // ==================== STUDENT PRIVATE STUDY VAULT COLLECTIONS ====================
    // Spec invariant #6 — Size & schema bounds: keys().hasAll/hasOnly on every write,
    // per-field .size() / range / type bounds, and isValidId() on every doc path.

    // vault_state/{docId} — "summary" (study stats) and "privacy" (explicit diagnostic consent)
    function hasDiagnosticConsent() {
      return exists(/databases/$(database)/documents/vault_state/privacy) &&
        get(/databases/$(database)/documents/vault_state/privacy).data.get('diagnosticConsent', false) == true;
    }

    function isValidVaultState(data) {
      return data.keys().hasAll(['streakDays', 'avgScorePct', 'testsCompleted', 'dailyGoalQ', 'completedChaptersCount', 'createdAt', 'updatedAt']) &&
        data.keys().hasOnly(['streakDays', 'avgScorePct', 'testsCompleted', 'dailyGoalQ', 'completedChaptersCount', 'createdAt', 'updatedAt']) &&
        data.streakDays is number && data.streakDays >= 1 && data.streakDays <= 3650 &&
        data.avgScorePct is number && data.avgScorePct >= 0 && data.avgScorePct <= 100 &&
        data.testsCompleted is number && data.testsCompleted >= 0 && data.testsCompleted <= 100000 &&
        data.dailyGoalQ is number && data.dailyGoalQ >= 5 && data.dailyGoalQ <= 200 &&
        data.completedChaptersCount is number && data.completedChaptersCount >= 0 && data.completedChaptersCount <= 150 &&
        data.createdAt is timestamp && data.updatedAt is timestamp;
    }

    function isValidVaultPrivacy(data) {
      return data.keys().hasAll(['diagnosticConsent', 'updatedAtIso', 'createdAt', 'updatedAt']) &&
        data.keys().hasOnly(['diagnosticConsent', 'updatedAtIso', 'createdAt', 'updatedAt']) &&
        data.diagnosticConsent is bool &&
        data.updatedAtIso is string && data.updatedAtIso.size() >= 1 && data.updatedAtIso.size() <= 64 &&
        data.createdAt is timestamp && data.updatedAt is timestamp;
    }

    match /vault_state/{docId} {
      allow read: if isVaultOwner() || (isMasterAdmin() && (docId == 'privacy' || hasDiagnosticConsent()));
      allow create: if isVaultOwner() && isValidId(docId) && temporalCreateOk(incoming()) && (
        (docId == 'privacy' && isValidVaultPrivacy(incoming())) ||
        (docId != 'privacy' && isValidVaultState(incoming()))
      );
      allow update: if isVaultOwner() && isValidId(docId) && temporalUpdateOk(incoming()) && (
        (docId == 'privacy' && isValidVaultPrivacy(incoming())) ||
        (docId != 'privacy' && isValidVaultState(incoming()))
      );
    }

    // test_history/{entryId}
    function isValidTestHistory(data) {
      return data.keys().hasAll(['title', 'subjectId', 'mode', 'score', 'maxMarks', 'percentage', 'accuracyPct', 'correctCount', 'wrongCount', 'skippedCount', 'durationSec', 'timestampIso', 'createdAt', 'updatedAt']) &&
        data.keys().hasOnly(['title', 'subjectId', 'mode', 'score', 'maxMarks', 'percentage', 'accuracyPct', 'correctCount', 'wrongCount', 'skippedCount', 'durationSec', 'timestampIso', 'createdAt', 'updatedAt']) &&
        data.title is string && data.title.size() >= 1 && data.title.size() <= 140 &&
        data.subjectId is string && data.subjectId.size() >= 1 && data.subjectId.size() <= 32 &&
        data.mode is string && data.mode.size() >= 1 && data.mode.size() <= 32 &&
        data.score is number && data.score >= 0 && data.score <= 1000 &&
        data.maxMarks is number && data.maxMarks >= 1 && data.maxMarks <= 1000 &&
        data.percentage is number && data.percentage >= 0 && data.percentage <= 100 &&
        data.accuracyPct is number && data.accuracyPct >= 0 && data.accuracyPct <= 100 &&
        data.correctCount is number && data.correctCount >= 0 && data.correctCount <= 1000 &&
        data.wrongCount is number && data.wrongCount >= 0 && data.wrongCount <= 1000 &&
        data.skippedCount is number && data.skippedCount >= 0 && data.skippedCount <= 1000 &&
        data.durationSec is number && data.durationSec >= 0 && data.durationSec <= 86400 &&
        data.timestampIso is string && data.timestampIso.size() >= 1 && data.timestampIso.size() <= 64 &&
        data.createdAt is timestamp && data.updatedAt is timestamp;
    }

    match /test_history/{entryId} {
      allow read: if isVaultOwner() || (isMasterAdmin() && hasDiagnosticConsent());
      allow create: if isVaultOwner() && isValidId(entryId) && isValidTestHistory(incoming()) && temporalCreateOk(incoming());
      allow update: if isVaultOwner() && isValidId(entryId) && isValidTestHistory(incoming()) && temporalUpdateOk(incoming());
    }

    // chapter_progress/{chapterKey}
    function isValidChapterProgress(data) {
      return data.keys().hasAll(['chapterKey', 'completed', 'completedAtMs', 'createdAt', 'updatedAt']) &&
        data.keys().hasOnly(['chapterKey', 'completed', 'completedAtMs', 'createdAt', 'updatedAt']) &&
        data.chapterKey is string && data.chapterKey.size() >= 1 && data.chapterKey.size() <= 64 &&
        data.completed is bool &&
        data.completedAtMs is number && data.completedAtMs >= 0 &&
        data.createdAt is timestamp && data.updatedAt is timestamp;
    }

    match /chapter_progress/{chapterKey} {
      allow read: if isVaultOwner() || (isMasterAdmin() && hasDiagnosticConsent());
      allow create: if isVaultOwner() && isValidId(chapterKey) && isValidChapterProgress(incoming()) && temporalCreateOk(incoming());
      allow update: if isVaultOwner() && isValidId(chapterKey) && isValidChapterProgress(incoming()) && temporalUpdateOk(incoming());
    }

    // focus_logs/{logId}
    function isValidFocusLog(data) {
      return data.keys().hasAll(['subjectId', 'chapterId', 'totalMinutes', 'sessions', 'createdAt', 'updatedAt']) &&
        data.keys().hasOnly(['subjectId', 'chapterId', 'totalMinutes', 'sessions', 'createdAt', 'updatedAt']) &&
        data.subjectId is string && data.subjectId.size() >= 1 && data.subjectId.size() <= 32 &&
        data.chapterId is number && data.chapterId >= 0 && data.chapterId <= 10000 &&
        data.totalMinutes is number && data.totalMinutes >= 0 && data.totalMinutes <= 1000000 &&
        data.sessions is number && data.sessions >= 0 && data.sessions <= 100000 &&
        data.createdAt is timestamp && data.updatedAt is timestamp;
    }

    match /focus_logs/{logId} {
      allow read: if isVaultOwner() || (isMasterAdmin() && hasDiagnosticConsent());
      allow create: if isVaultOwner() && isValidId(logId) && isValidFocusLog(incoming()) && temporalCreateOk(incoming());
      allow update: if isVaultOwner() && isValidId(logId) && isValidFocusLog(incoming()) && temporalUpdateOk(incoming());
    }

    // bookmarks/{bookmarkId}
    function isValidBookmark(data) {
      return data.keys().hasAll(['subjectId', 'chapterId', 'title', 'savedAt', 'createdAt', 'updatedAt']) &&
        data.keys().hasOnly(['subjectId', 'chapterId', 'title', 'savedAt', 'createdAt', 'updatedAt']) &&
        data.subjectId is string && data.subjectId.size() >= 1 && data.subjectId.size() <= 32 &&
        data.chapterId is number && data.chapterId >= 0 && data.chapterId <= 10000 &&
        data.title is string && data.title.size() >= 1 && data.title.size() <= 120 &&
        data.savedAt is string && data.savedAt.size() >= 1 && data.savedAt.size() <= 64 &&
        data.createdAt is timestamp && data.updatedAt is timestamp;
    }

    match /bookmarks/{bookmarkId} {
      allow read: if isVaultOwner() || (isMasterAdmin() && hasDiagnosticConsent());
      allow create: if isVaultOwner() && isValidId(bookmarkId) && isValidBookmark(incoming()) && temporalCreateOk(incoming());
      allow update: if isVaultOwner() && isValidId(bookmarkId) && isValidBookmark(incoming()) && temporalUpdateOk(incoming());
    }

    // ==================== TOPPER STRATEGY SHARING: public_notes ====================
    // public_notes/{noteId}
    // READ: intentionally public (read: if true) — any user may read a topper's published
    // strategy notes, and the admin inspector (topperService.fetchStrategyNotesFromTopper)
    // mounts the student's app WITHOUT signing in, so unauthenticated reads must succeed.
    // Gating reads to owner would break cross-topper note discovery and inspector flow.
    // WRITE: vault owner only, schema bounded, and body size-capped (unbounded-write protection).
    function isValidPublicNote(data) {
      return data.keys().hasAll(['authorUid', 'authorName', 'authorDistrict', 'subjectId', 'title', 'body', 'tags', 'createdAtIso', 'createdAt', 'updatedAt']) &&
        data.keys().hasOnly(['authorUid', 'authorName', 'authorDistrict', 'subjectId', 'title', 'body', 'tags', 'createdAtIso', 'createdAt', 'updatedAt']) &&
        data.authorUid is string && data.authorUid.size() >= 1 && data.authorUid.size() <= 128 &&
        data.authorName is string && data.authorName.size() >= 1 && data.authorName.size() <= 64 &&
        data.authorDistrict is string && data.authorDistrict.size() >= 1 && data.authorDistrict.size() <= 48 &&
        data.subjectId is string && data.subjectId.size() >= 1 && data.subjectId.size() <= 32 &&
        data.title is string && data.title.size() >= 1 && data.title.size() <= 120 &&
        data.body is string && data.body.size() >= 1 && data.body.size() <= 4000 &&
        data.tags is list && data.tags.size() <= 5 && data.tags.all(t, t is string && t.size() <= 24) &&
        data.createdAtIso is string && data.createdAtIso.size() >= 1 && data.createdAtIso.size() <= 64 &&
        data.createdAt is timestamp && data.updatedAt is timestamp;
    }

    match /public_notes/{noteId} {
      allow read: if true;
      allow create: if isVaultOwner() && isValidId(noteId) && isValidPublicNote(incoming()) && temporalCreateOk(incoming());
      allow update: if isVaultOwner() && isValidId(noteId) && isValidPublicNote(incoming()) && temporalUpdateOk(incoming());
    }
  }
}
`;
}

async function googleRestFetch<T = Record<string, unknown>>(
  url: string,
  accessToken: string,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH'; body?: unknown; timeoutMs?: number } = {},
): Promise<{ status: number; ok: boolean; data: T | null; errorText: string }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), options.timeoutMs || 22000) : null;
  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const resp = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller?.signal,
    });
    const text = await resp.text();
    let parsed: T | null = null;
    try {
      parsed = text.trim() ? (JSON.parse(text) as T) : null;
    } catch {
      parsed = null;
    }
    return {
      status: resp.status,
      ok: resp.ok,
      data: parsed,
      errorText: resp.ok ? '' : text.slice(0, 320),
    };
  } catch (err) {
    return {
      status: 0,
      ok: false,
      data: null,
      errorText: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

async function pollOperation(
  baseUrl: string,
  opName: string,
  accessToken: string,
  maxAttempts = 16,
  delayMs = 2000,
): Promise<{ done: boolean; error?: string; response?: Record<string, unknown> }> {
  const normalizedName = opName.replace(/^\/+/, '');
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => window.setTimeout(r, delayMs));
    const res = await googleRestFetch<{
      done?: boolean;
      error?: { message?: string };
      response?: Record<string, unknown>;
    }>(`${baseUrl}/${normalizedName}`, accessToken);
    if (!res.ok) {
      return { done: false, error: res.errorText || `HTTP ${res.status}` };
    }
    if (res.data?.done) {
      if (res.data.error?.message) {
        return { done: true, error: res.data.error.message };
      }
      return { done: true, response: res.data.response };
    }
  }
  return { done: false, error: 'Operation timed out while provisioning cloud resource.' };
}

function isQuotaOrPermissionFailure(status: number, errorText: string): boolean {
  const lower = errorText.toLowerCase();
  return (
    status === 401 ||
    status === 403 ||
    status === 429 ||
    lower.includes('quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('permission_denied') ||
    lower.includes('tos') ||
    lower.includes('billing')
  );
}

/**
 * Automatically provisions a dedicated personal Firebase project + asia-south1 (Mumbai)
 * Cloud Firestore + owner/admin/public_notes security rules inside the student's own
 * Google account. Falls back gracefully to encrypted local_fallback if GCP quota,
 * consent, or restricted iframe/WebView prevents auto-provisioning.
 */
export async function provisionStudentPersonalVault(params: {
  uid: string;
  email: string;
  displayName: string;
  oauthAccessToken: string | null;
  onProgress?: (_ev: ProvisioningProgressEvent) => void;
}): Promise<ProvisioningOutcome> {
  const { uid, email, displayName, oauthAccessToken, onProgress } = params;
  const projectId = buildStudentProjectId(uid);

  const report = (
    stage: ProvisioningStageId,
    percent: number,
    labelEn: string,
    labelHi: string,
    detail?: string,
  ) => {
    onProgress?.({ stage, percent, labelEn, labelHi, detail });
  };

  const fallbackResult = async (
    reason: string,
    userMessageEn: string,
    userMessageHi: string,
  ): Promise<ProvisioningOutcome> => {
    report('fallback', 100, userMessageEn, userMessageHi, reason);
    try {
      clearEncryptedByobConfigLocally(uid);
      await savePersonalVaultConfigToMaster(uid, null, 'local_fallback');
    } catch {
      // non-fatal — allow student to study seamlessly
    }
    return {
      ok: false,
      storageMode: 'local_fallback',
      personalFirebaseConfig: null,
      projectId: null,
      reason,
      userMessageEn,
      userMessageHi,
    };
  };

  report(
    'checking_token',
    10,
    'Checking cloud vault permissions...',
    'क्लाउड वॉल्ट अनुमति जाँची जा रही है...',
  );

  if (!oauthAccessToken) {
    return fallbackResult(
      'missing_oauth_token',
      'Signed in! Switched to Encrypted Local Vault mode (cloud auto-setup requires Google Cloud scope). You can connect a personal vault anytime in Settings.',
      'साइन-इन सफल! एन्क्रिप्टेड लोकल वॉल्ट मोड सक्रिय है। आप सेटिंग्स से कभी भी पर्सनल क्लाउड वॉल्ट जोड़ सकते हैं।',
    );
  }

  // 1. Create (or locate existing) dedicated GCP project in student's Google account
  report(
    'creating_project',
    24,
    `Creating personal cloud project (${projectId})...`,
    `व्यक्तिगत क्लाउड प्रोजेक्ट (${projectId}) बनाया जा रहा है...`,
  );

  const createProj = await googleRestFetch<{ name?: string; done?: boolean }>(
    `${CRM_API}/projects`,
    oauthAccessToken,
    {
      method: 'POST',
      body: {
        projectId,
        displayName: `Study Vault ${(displayName || 'Student').slice(0, 14)}`.trim(),
      },
    },
  );

  if (!createProj.ok && createProj.status !== 409) {
    if (isQuotaOrPermissionFailure(createProj.status, createProj.errorText)) {
      return fallbackResult(
        `gcp_project_quota_or_perm_${createProj.status}`,
        'Your Google account reached its free cloud project limit or restricted auto-provisioning. Encrypted Local Vault + JSON Backup is ready!',
        'आपके Google खाते की मुफ्त क्लाउड प्रोजेक्ट सीमा पूर्ण है या अनुमति सीमित है। एन्क्रिप्टेड लोकल वॉल्ट व JSON बैकअप तैयार है!',
      );
    }
    return fallbackResult(
      `gcp_project_failed_${createProj.status}`,
      'Cloud vault setup paused due to network/environment restrictions. Activated Encrypted Local Vault so you can study immediately.',
      'नेटवर्क/पर्यावरण सीमा के कारण क्लाउड सेटअप रुका। तुरंत पढ़ाई के लिए एन्क्रिप्टेड लोकल वॉल्ट सक्रिय किया गया।',
    );
  }

  if (createProj.ok && createProj.data?.name && !createProj.data.done) {
    const op = await pollOperation(CRM_API, createProj.data.name, oauthAccessToken, 12, 2000);
    if (op.error) {
      return fallbackResult(
        `gcp_project_op_error`,
        'Personal cloud project creation could not finish right now. Switched safely to Encrypted Local Vault.',
        'व्यक्तिगत क्लाउड प्रोजेक्ट अभी पूरा नहीं हो सका। सुरक्षित रूप से एन्क्रिप्टेड लोकल वॉल्ट सक्रिय किया गया।',
      );
    }
  }

  // 2. Enable Firebase on the newly created project
  report(
    'enabling_firebase',
    42,
    'Enabling Firebase services on your study vault...',
    'आपके स्टडी वॉल्ट पर Firebase सेवाएँ सक्रिय हो रही हैं...',
  );

  const addFb = await googleRestFetch<{ name?: string; done?: boolean }>(
    `${FIREBASE_MGMT_API}/projects/${projectId}:addFirebase`,
    oauthAccessToken,
    { method: 'POST', body: {} },
  );

  if (!addFb.ok && addFb.status !== 409) {
    return fallbackResult(
      `firebase_enable_failed_${addFb.status}`,
      'Could not auto-enable Firebase on this Google account (Terms or quota check needed). Activated Encrypted Local Vault.',
      'इस Google खाते पर Firebase स्वतः सक्रिय नहीं हो सका। एन्क्रिप्टेड लोकल वॉल्ट चालू किया गया।',
    );
  }
  if (addFb.ok && addFb.data?.name && !addFb.data.done) {
    await pollOperation(FIREBASE_MGMT_API, addFb.data.name, oauthAccessToken, 12, 2000);
  }

  // 3. Register Web App & fetch config (apiKey, authDomain, projectId, appId)
  report(
    'registering_webapp',
    58,
    'Registering multi-device Web App credentials...',
    'मल्टी-डिवाइस वेब ऐप कॉन्फ़िगरेशन तैयार हो रहा है...',
  );

  let webAppId = '';
  const listApps = await googleRestFetch<{ apps?: Array<{ appId?: string }> }>(
    `${FIREBASE_MGMT_API}/projects/${projectId}/webApps`,
    oauthAccessToken,
  );
  if (listApps.ok && listApps.data?.apps?.length && listApps.data.apps[0].appId) {
    webAppId = listApps.data.apps[0].appId;
  } else {
    const createApp = await googleRestFetch<{ name?: string; done?: boolean; response?: { appId?: string } }>(
      `${FIREBASE_MGMT_API}/projects/${projectId}/webApps`,
      oauthAccessToken,
      { method: 'POST', body: { displayName: 'BSEB Study Vault Web' } },
    );
    if (createApp.ok && createApp.data?.response?.appId) {
      webAppId = createApp.data.response.appId;
    } else if (createApp.ok && createApp.data?.name) {
      const appOp = await pollOperation(FIREBASE_MGMT_API, createApp.data.name, oauthAccessToken, 10, 1800);
      webAppId = String(appOp.response?.appId || '');
    }
  }

  if (!webAppId) {
    return fallbackResult(
      'webapp_registration_failed',
      'Web App registration timed out. Your Encrypted Local Vault is active and you can retry cloud setup anytime.',
      'वेब ऐप पंजीकरण पूरा नहीं हो सका। एन्क्रिप्टेड लोकल वॉल्ट सक्रिय है; आप बाद में पुनः प्रयास कर सकते हैं।',
    );
  }

  const cfgResp = await googleRestFetch<PersonalFirebaseConfig>(
    `${FIREBASE_MGMT_API}/projects/${projectId}/webApps/${encodeURIComponent(webAppId)}/config`,
    oauthAccessToken,
  );

  if (!cfgResp.ok || !isValidPersonalConfig(cfgResp.data)) {
    return fallbackResult(
      'webapp_config_unavailable',
      'Could not retrieve personal Firebase config yet. Encrypted Local Vault is active.',
      'व्यक्तिगत Firebase कॉन्फ़िगरेशन प्राप्त नहीं हो सका। एन्क्रिप्टेड लोकल वॉल्ट सक्रिय है।',
    );
  }

  const personalConfig: PersonalFirebaseConfig = {
    apiKey: cfgResp.data.apiKey,
    authDomain: cfgResp.data.authDomain || `${projectId}.firebaseapp.com`,
    projectId: cfgResp.data.projectId || projectId,
    storageBucket: cfgResp.data.storageBucket || `${projectId}.firebasestorage.app`,
    messagingSenderId: cfgResp.data.messagingSenderId || '',
    appId: cfgResp.data.appId,
  };

  // 4. Provision Cloud Firestore database in asia-south1 (Mumbai)
  report(
    'creating_firestore',
    74,
    'Provisioning Cloud Firestore in Mumbai (asia-south1)...',
    'मुंबई (asia-south1) में Cloud Firestore डेटाबेस बन रहा है...',
  );

  const createDb = await googleRestFetch<{ name?: string; done?: boolean }>(
    `${FIRESTORE_ADMIN_API}/projects/${projectId}/databases?databaseId=(default)`,
    oauthAccessToken,
    {
      method: 'POST',
      body: {
        locationId: 'asia-south1',
        type: 'FIRESTORE_NATIVE',
      },
    },
  );

  if (!createDb.ok && createDb.status !== 409) {
    return fallbackResult(
      `firestore_provision_failed_${createDb.status}`,
      'Firestore database creation was restricted on this Google account. Activated Encrypted Local Vault.',
      'इस Google खाते पर Firestore डेटाबेस सीमित है। एन्क्रिप्टेड लोकल वॉल्ट चालू किया गया।',
    );
  }
  if (createDb.ok && createDb.data?.name && !createDb.data.done) {
    await pollOperation(FIRESTORE_ADMIN_API, createDb.data.name, oauthAccessToken, 12, 2000);
  }

  // 5. Deploy personal Firestore Security Rules (Owner RW, Admin RO, public_notes public RO)
  report(
    'deploying_rules',
    86,
    'Deploying private security rules (Owner + Admin + Topper Notes)...',
    'सुरक्षा नियम तैनात किए जा रहे हैं...',
  );

  const rulesSource = buildPersonalVaultSecurityRules(email, MASTER_ADMIN_EMAIL);
  const rulesetRes = await googleRestFetch<{ name?: string }>(
    `${FIREBASE_RULES_API}/projects/${projectId}/rulesets`,
    oauthAccessToken,
    {
      method: 'POST',
      body: {
        source: {
          files: [{ name: 'firestore.rules', content: rulesSource }],
        },
      },
    },
  );

  if (rulesetRes.ok && rulesetRes.data?.name) {
    await googleRestFetch(
      `${FIREBASE_RULES_API}/projects/${projectId}/releases/cloud.firestore`,
      oauthAccessToken,
      {
        method: 'PUT',
        body: {
          name: `projects/${projectId}/releases/cloud.firestore`,
          rulesetName: rulesetRes.data.name,
        },
      },
    );
  }

  // 6. Save personalFirebaseConfig & storageMode into Master users/{uid}
  report(
    'saving_config',
    95,
    'Linking personal cloud vault to your account...',
    'आपका क्लाउड वॉल्ट खाते से जोड़ा जा रहा है...',
  );

  await saveEncryptedByobConfigLocally(uid, personalConfig);
  await savePersonalVaultConfigToMaster(uid, personalConfig, 'personal_firebase');

  report(
    'completed',
    100,
    'Personal Cloud Study Vault ready in Mumbai (asia-south1)!',
    'आपका व्यक्तिगत क्लाउड स्टडी वॉल्ट मुंबई (asia-south1) में तैयार है!',
  );

  return {
    ok: true,
    storageMode: 'personal_firebase',
    personalFirebaseConfig: personalConfig,
    projectId,
    reason: 'provisioned',
    userMessageEn: `Personal Cloud Study Vault (${projectId}) is live in asia-south1! All devices now sync in real time.`,
    userMessageHi: `आपका क्लाउड स्टडी वॉल्ट (${projectId}) asia-south1 में लाइव है! सभी डिवाइस रीयलटाइम सिंक होंगे।`,
  };
}

/**
 * Allows a student who hit Google Cloud quota to manually link an existing personal
 * Firebase Web App config JSON (or switch cleanly back to encrypted local fallback).
 */
export async function connectManualPersonalVault(
  uid: string,
  rawConfig: unknown,
): Promise<{ ok: boolean; config: PersonalFirebaseConfig | null; error?: string }> {
  if (!isValidPersonalConfig(rawConfig)) {
    return {
      ok: false,
      config: null,
      error: 'Invalid Firebase Web App config. Required: apiKey, authDomain, projectId, appId.',
    };
  }
  const clean: PersonalFirebaseConfig = {
    apiKey: rawConfig.apiKey.trim(),
    authDomain: rawConfig.authDomain.trim(),
    projectId: rawConfig.projectId.trim(),
    storageBucket: (rawConfig.storageBucket || `${rawConfig.projectId.trim()}.firebasestorage.app`).trim(),
    messagingSenderId: (rawConfig.messagingSenderId || '').trim(),
    appId: rawConfig.appId.trim(),
  };
  await saveEncryptedByobConfigLocally(uid, clean);
  await savePersonalVaultConfigToMaster(uid, clean, 'personal_firebase');
  return { ok: true, config: clean };
}
