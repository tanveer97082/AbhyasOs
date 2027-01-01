package com.abhyasos.prep

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStream
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale

/**
 * Firestore REST manager for the in-app Admin Panel plus scoped student/public
 * app_config and uninstall-lock helpers. Admin operations strictly verify
 * GoogleSignInManager.isAdmin(context).
 *
 * Cohesive method groups live as `AdminPanelManager` extensions under `admin/`:
 * - AdminPanelFirestoreOps.kt
 * - AdminPanelContentOps.kt
 * - AdminPanelContentQaAndImport.kt
 * - AdminPanelPlatformOps.kt
 * - AdminPanelStaffAndAccess.kt
 * - AdminPanelPrivacyAndSecurity.kt
 */
object AdminPanelManager {
    // New content status support
    internal val ALLOWED_CONTENT_STATUSES = setOf("draft", "in-review", "approved", "published", "scheduled", "archived", "trash")

    data class ContentStatusResponse(
        val status: String,
        val publishAt: String?,
        val classId: String,
        val subjectId: String,
        val chapterId: Int,
        val titleEnglish: String,
        val titleHindi: String,
        val overview: String,
        val fullNotesHtml: String,
        val fullNotesHtmlEn: String,
        val version: Int,
        val revisionId: String,
        val updatedAt: String
    )

    internal const val TAG = "AdminPanel"
    // Sub-phase 4.4: in-memory TTL cache for dashboard data so repeated fetches
    // within the window reuse the last result and avoid repeated Firestore reads.
    private const val DASHBOARD_CACHE_TTL_MS = 60_000L
    private data class DashboardCache(val data: String, val fetchedAtMs: Long)
    private var dashboardCache: DashboardCache? = null

    // Phase 8.2: offline chapter cache key prefix. Recently-read chapter notes are
    // persisted to SharedPreferences so the admin can open them while offline.
    private const val OFFLINE_CHAPTER_TTL_MS = 7 * 24 * 60 * 60 * 1000L
    private const val PREF_OFFLINE_CHAPTER = "admin_offline_chapter_v1"
    private const val PREF_OFFLINE_CHAPTER_TS = "admin_offline_chapter_ts_v1"
    internal const val PREF_QUESTION_OVERRIDES = "admin_question_overrides_v1"
    internal const val PREF_AUTH_SETTINGS = "app_config_auth_settings_v1"
    internal const val PREF_ADMIN_LAST_ACTIVITY = "admin_last_activity_ms"
    internal const val PREF_ADMIN_REAUTH_AT = "admin_reauth_at_ms"
    internal val SAFE_COLLECTION_REGEX = Regex("^[a-zA-Z0-9_-]{1,64}$")
    internal val SAFE_DOC_PATH_REGEX = Regex("^[a-zA-Z0-9_/-]{3,160}$")
    internal val PUBLIC_APP_CONFIG_DOCS = setOf(
        "auth_settings",
        "update_router",
        "view_as_policy",
        "firebase_rules_meta",
        "feature_controls"
    )

    // PHP CMS host (same single config source as the portal edge-content fetch
    // in MainActivityWebView.isAllowedEdgeContentUrl: abhyasos.dpdns.org).
    internal const val PHP_BASE_URL = "https://abhyasos.dpdns.org"
    internal val SAFE_CLASS_SUBJECT_REGEX = Regex("^[a-zA-Z0-9_-]{1,64}$")

    fun getLocalQuestionOverridesJson(context: Context): String {
        return AppPreferences.prefs(context).getString(PREF_QUESTION_OVERRIDES, "{}").orEmpty().ifBlank { "{}" }
    }

    fun getLocalAuthSettingsJson(context: Context): String {
        return AppPreferences.prefs(context).getString(PREF_AUTH_SETTINGS, "{}").orEmpty().ifBlank { "{}" }
    }

    internal fun cacheAuthSettingsLocally(context: Context, settings: JSONObject) {
        if (settings.length() == 0) return
        AppPreferences.prefs(context).edit().putString(PREF_AUTH_SETTINGS, settings.toString()).apply()
    }

    internal fun baseUrl(): String = AdminPanelFirestoreHelpers.baseUrl()

    internal val SAFE_UID_REGEX = Regex("^[a-zA-Z0-9_-]{1,128}$")

    suspend fun fetchDashboardData(context: Context): Result<String> = withContext(Dispatchers.IO) {
        // Sub-phase 4.4: reuse the in-memory dashboard cache within the TTL
        // window to avoid repeated Firestore reads on every open.
        val now = System.currentTimeMillis()
        dashboardCache?.takeIf { now - it.fetchedAtMs < DASHBOARD_CACHE_TTL_MS }?.let {
            return@withContext Result.success(it.data)
        }

        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val users = AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/users", token, 50)
                .map { AdminPanelFirestoreHelpers.redactUserRecordSecrets(it) }
            val crashes = AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/crash_reports", token, 30)
            val activeLiveEvent = AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/community_config/active_live_event", token)
            val broadcastNotice = AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/community_config/broadcast_notice", token)
            val overrides = AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/question_overrides", token, 2000)
            cacheOverridesLocally(context, overrides)
            val questionBankDocs = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/question_bank", token, 2000)
            }.getOrDefault(emptyList())
            val uninstallRequests = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/uninstall_requests", token, 50)
            }.getOrDefault(emptyList())
            val customRoles = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/custom_roles", token, 50)
            }.getOrDefault(emptyList())
            val authSettings = runCatching {
                AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/app_config/auth_settings", token)
            }.getOrNull()
            if (authSettings != null && authSettings.length() > 0) {
                cacheAuthSettingsLocally(context, authSettings)
            }
            val viewAsPolicy = runCatching {
                AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/app_config/view_as_policy", token)
            }.getOrNull()
            val featureControls = runCatching {
                AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/app_config/feature_controls", token)
            }.getOrNull()
            if (featureControls != null && featureControls.length() > 0) {
                AppPreferences.setFeatureControlsJson(context, featureControls.toString())
            }
            val updateRouter = runCatching {
                AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/app_config/update_router", token)
            }.getOrNull()
            if (updateRouter != null && updateRouter.length() > 0) {
                AppPreferences.setUpdateRouterJson(context, updateRouter.toString())
            }
            val auditLogs = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/admin_audit", token, 50)
                    .sortedByDescending { it.optString("timestampIso", "") }
                    .take(50)
            }.getOrDefault(emptyList())
            val deletionRequests = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/data_deletion_requests", token, 50)
                    .sortedByDescending { it.optString("requestedAt", "") }
            }.getOrDefault(emptyList())
            val liveTests = mutableListOf<JSONObject>()
            if (activeLiveEvent != null && activeLiveEvent.length() > 0) {
                activeLiveEvent.put("_docId", "active_live_event")
                liveTests.add(activeLiveEvent)
            }

            val out = JSONObject().apply {
                put("users", JSONArray(users))
                put("crashReports", JSONArray(crashes))
                put("liveTests", JSONArray(liveTests))
                put("questionOverrides", JSONObject(getLocalQuestionOverridesJson(context)))
                put("questionBankDocs", JSONArray(questionBankDocs))
                // activeLiveEvent and broadcastNotice are intentionally omitted here:
                // the portal consumes them via onNativeCommunityStateResult (community-state sync),
                // not via onNativeAdminData. Keeping them here would be dead payload.
                put("uninstallRequests", JSONArray(uninstallRequests))
                put("customRoles", JSONArray(customRoles))
                put("authSettings", authSettings ?: JSONObject.NULL)
                put("viewAsPolicy", viewAsPolicy ?: JSONObject.NULL)
                put("featureControls", featureControls ?: JSONObject.NULL)
                put("updateRouter", updateRouter ?: JSONObject.NULL)
                put("auditLogs", JSONArray(auditLogs))
                put("deletionRequests", JSONArray(deletionRequests))
                put("usersCount", users.size)
                put("crashReportsCount", crashes.size)
                put("auditLogsCount", auditLogs.size)
                put("pendingRequestsCount", deletionRequests.size)
                put("fetchedAt", System.currentTimeMillis())
            }.toString()
            val result = Result.success(out)
            dashboardCache = DashboardCache(out, System.currentTimeMillis())
            result
        } catch (ex: Exception) {
            Log.e(TAG, "fetchDashboardData failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * MCQ QA report item (parsed from GET /api/admin/content/mcqs/qa-report).
     */
    data class McqQaItem(
        val mcqId: String,
        val chapterId: Int,
        val chapterTitleEn: String,
        val chapterTitleHi: String,
        val subjectId: String,
        val classId: String,
        val tier: String,
        val difficulty: String,
        val topicId: String,
        val questionEn: String,
        val questionHi: String,
        val hasAnswerKey: Boolean,
        val hasExplanation: Boolean,
        val issues: List<String>,
    )

    /**
     * MCQ QA report response (parsed from GET /api/admin/content/mcqs/qa-report).
     */
    data class McqQaReport(
        val summary: Map<String, Any>,
        val items: List<McqQaItem>,
        val meta: Map<String, Any>?,
    )

    internal fun readBody(stream: InputStream?): String {
        if (stream == null) return ""
        return BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
    }

    internal fun readErrorBody(conn: HttpURLConnection): String {
        return runCatching { readBody(conn.errorStream) }.getOrDefault("")
    }

    /**
     * PHP admin request with silent token refresh + one retry on HTTP 401.
     * `requireAdminToken` validates the admin session first; if the request
     * returns 401 mid-flight the ID token is force-refreshed once and the call
     * is retried silently, so background jobs don't surface a 401 after login.
     * `build` receives the open connection (response already 2xx) and returns
     * the parsed result.
     */
    internal suspend fun <T> phpAdminRequest(
        context: Context,
        method: String,
        path: String,
        connectTimeout: Int = 15000,
        readTimeout: Int = 15000,
        body: String? = null,
        build: suspend (HttpURLConnection) -> T
    ): T {
        val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
        var currentToken = token
        var attempt = 0
        while (attempt < 2) {
            val conn = (URL("$PHP_BASE_URL$path").openConnection() as HttpURLConnection).apply {
                requestMethod = method
                setRequestProperty("Authorization", "Bearer $currentToken")
                if (body != null) {
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                    doOutput = true
                }
                this.connectTimeout = connectTimeout
                this.readTimeout = readTimeout
            }
            try {
                if (body != null) {
                    OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body) }
                }
                val code = conn.responseCode
                if (code == 401 && attempt == 0) {
                    val fresh = GoogleSignInManager.forceRefreshIdToken(context)
                        ?: GoogleSignInManager.ensureFreshIdToken(context)
                        ?: throw IllegalStateException("Auth token missing — please sign in again.")
                    currentToken = fresh
                    attempt++
                    continue
                }
                if (code !in 200..299) {
                    val err = readErrorBody(conn).take(500)
                    throw IllegalStateException("PHP $method $path failed ($code): $err")
                }
                return build(conn)
            } finally {
                conn.disconnect()
            }
        }
        throw IllegalStateException("PHP $method $path failed after auth retry")
    }

    // Phase 8.2: retry an idempotent network block with exponential backoff.
    // Used for PHP/Firestore GET calls so transient failures (timeout, dropped
    // connection) self-heal instead of surfacing an error to the admin.
    internal suspend fun <T> fetchWithRetry(
        maxAttempts: Int = 3,
        baseDelayMs: Long = 800,
        block: suspend () -> T
    ): T {
        var lastEx: Exception? = null
        for (attempt in 1..maxAttempts) {
            try {
                return block()
            } catch (ex: Exception) {
                lastEx = ex
                if (attempt < maxAttempts) {
                    delay(baseDelayMs * (1L shl (attempt - 1)))
                }
            }
        }
        throw lastEx ?: IllegalStateException("fetchWithRetry failed without an exception")
    }

    // Phase 8.2: best-effort network availability check for the offline indicator.
    private fun isNetworkAvailable(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
        val net = cm.activeNetwork
        if (net == null) return false
        val caps = cm.getNetworkCapabilities(net) ?: return false
        return caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
            || caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
            || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
    }

    private fun offlineChapterKey(classId: String, subjectId: String, chapterId: Int): String {
        return "$PREF_OFFLINE_CHAPTER$classId$subjectId$chapterId"
    }

    private fun offlineChapterTsKey(classId: String, subjectId: String, chapterId: Int): String {
        return "$PREF_OFFLINE_CHAPTER_TS$classId$subjectId$chapterId"
    }

    /** Persist a successfully fetched chapter so it can be opened offline. */
    internal fun cacheChapterOffline(context: Context, classId: String, subjectId: String, chapterId: Int, json: String) {
        val editor = AppPreferences.prefs(context).edit()
        editor.putString(offlineChapterKey(classId, subjectId, chapterId), json)
        editor.putLong(offlineChapterTsKey(classId, subjectId, chapterId), System.currentTimeMillis())
        editor.apply()
    }

    /** Read a cached chapter, or null if missing or older than the TTL. */
    internal fun getCachedChapterOffline(context: Context, classId: String, subjectId: String, chapterId: Int): String? {
        val ts = AppPreferences.prefs(context).getLong(offlineChapterTsKey(classId, subjectId, chapterId), 0L)
        if (System.currentTimeMillis() - ts > OFFLINE_CHAPTER_TTL_MS) return null
        return AppPreferences.prefs(context).getString(offlineChapterKey(classId, subjectId, chapterId), "")
            ?.takeIf { it.isNotBlank() }
    }

    private fun cacheOverridesLocally(context: Context, overrides: List<JSONObject>) {
        val root = runCatching { JSONObject(getLocalQuestionOverridesJson(context)) }.getOrDefault(JSONObject())
        for (o in overrides) {
            val sid = o.optString("subjectId").trim().lowercase()
            val qid = o.optString("questionId").trim()
            if (sid.isBlank() || qid.isBlank()) continue
            val subObj = root.optJSONObject(sid) ?: JSONObject()
            subObj.put(qid, o)
            root.put(sid, subObj)
        }
        AppPreferences.prefs(context).edit().putString(PREF_QUESTION_OVERRIDES, root.toString()).apply()
    }

    fun formatFirestoreErrorForUi(ex: Throwable, fallback: String): String {
        val raw = (ex.message ?: "").trim()
        Log.w(TAG, "Admin Firestore error: $raw", ex)
        val lower = raw.lowercase(Locale.US)
        return when {
            lower.contains("permission_denied") || lower.contains("permission-denied") || lower.contains(" 403") ->
                "Permission denied — verify admin sign-in and Firestore rules."
            lower.contains("not_found") || lower.contains("not-found") || lower.contains(" 404") ->
                "Requested cloud record was not found."
            lower.contains("failed_precondition") || lower.contains("failed-precondition") ->
                "Operation precondition/index check failed — check logs for details."
            lower.contains("unavailable") || lower.contains(" 503") || lower.contains("unable to resolve host") || lower.contains("timeout") ->
                "Network unavailable — check your connection and retry."
            lower.contains("deadline_exceeded") || lower.contains("deadline-exceeded") || lower.contains(" 504") ->
                "Request timed out — please try again."
            lower.contains("already_exists") || lower.contains("already-exists") || lower.contains(" 409") ->
                "This record already exists."
            else -> fallback
        }
    }

    suspend fun requestOwnDataDeletion(context: Context, reason: String): Result<String> =
        AdminPanelFirestoreHelpers.requestOwnDataDeletion(context, reason)

    suspend fun processDeletionRequest(context: Context, targetUid: String): Result<Int> =
        AdminPanelFirestoreHelpers.processDeletionRequest(context, targetUid)

    suspend fun rejectDeletionRequest(context: Context, targetUid: String): Result<Unit> =
        AdminPanelFirestoreHelpers.rejectDeletionRequest(context, targetUid)

    data class ThemeTokenEntry(val group: String, val key: String, val value: String)
    data class ThemeTokens(val tokens: List<ThemeTokenEntry>)
    data class HealthCheck(val name: String, val status: String, val latencyMs: Int, val detail: String? = null)
    data class HealthResponse(val ok: Boolean, val checkedAt: String, val requestId: String, val checks: List<HealthCheck>)

    internal fun phpV1Request(token: String, path: String, method: String = "GET", jsonBody: String? = null): String {
        val conn = (URL("$PHP_BASE_URL$path").openConnection() as HttpURLConnection).apply {
            requestMethod = method
            setRequestProperty("Authorization", "Bearer $token")
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            connectTimeout = 15000
            readTimeout = 15000
            if (jsonBody != null) {
                doOutput = true
            }
        }
        return try {
            if (jsonBody != null) {
                conn.outputStream.use { it.write(jsonBody.toByteArray(Charsets.UTF_8)) }
            }
            val code = conn.responseCode
            if (code !in 200..299) {
                val err = readErrorBody(conn).take(500)
                throw IllegalStateException("PHP v1 request failed ($code): $err")
            }
            readBody(conn.inputStream)
        } finally {
            conn.disconnect()
        }
    }

    data class JobStatus(val name: String, val status: String, val lastRun: String?, val lastFinished: String?, val retries: Int, val lastError: String?, val nextRun: String?, val alert: String?)
    data class JobStatusResponse(val ok: Boolean, val jobs: List<JobStatus>)

    data class BackupStatusResponse(
        val ok: Boolean,
        val status: String,
        val path: String?,
        val sizeBytes: Long?,
        val lastTime: String?,
        val encrypted: Boolean?,
        val integrityCheck: String?,
        val recoveryTimeMs: Int?,
        val outcome: String?
    )

    data class StaffSession(
        val id: String,
        val deviceName: String,
        val userAgent: String,
        val ipHash: String,
        val isCurrent: Boolean,
        val lastSeenAt: String?,
        val createdAt: String?,
        val expiresAt: String?,
        val revokedAt: String?,
    )

    data class LoginAlert(
        val id: String,
        val event: String,
        val deviceName: String?,
        val userAgent: String?,
        val ipHash: String?,
        val occurredAt: String?,
        val acknowledged: Boolean,
    )

    data class AccessPreset(
        val roleKey: String,
        val isPreset: Boolean,
        val displayName: String,
        val description: String?,
        val capabilities: List<String>,
    )

    data class AccessGrant(
        val id: Int,
        val name: String?,
        val email: String?,
        val role: String,
        val isBanned: Boolean,
        val capabilities: List<String>,
        val isStaff: Boolean,
        val grantExpiresAt: String?,
        val grantExpired: Boolean,
        val grantGrantedAt: String?,
        val lastSeenAt: String?,
    )

    data class AccessReview(
        val id: Int,
        val title: String,
        val scope: String,
        val startedBy: Int,
        val startedByName: String?,
        val startedAt: String?,
        val completedAt: String?,
        val decisionDeadline: String?,
        val status: String,
        val decisionCount: Int,
    )

    data class AccessReviewDecision(
        val id: Int,
        val userId: Int,
        val name: String?,
        val email: String?,
        val currentRole: String,
        val currentCapabilities: List<String>,
        val decidedRole: String?,
        val decision: String,
        val decidedBy: Int,
        val decidedAt: String?,
        val note: String?,
    )

    /** GET a JSON body from a PHP admin endpoint. */
    internal suspend fun phpGetJson(context: Context, path: String): Result<String> = withContext(Dispatchers.IO) {
        val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
        val conn = (URL("$PHP_BASE_URL$path").openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            setRequestProperty("Authorization", "Bearer $token")
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            connectTimeout = 15000
            readTimeout = 20000
        }
        try {
            val code = conn.responseCode
            val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
            if (code !in 200..299) {
                throw IllegalStateException("PHP GET $path failed ($code): ${text.take(500)}")
            }
            Result.success(text)
        } finally {
            conn.disconnect()
        }
    }

    /** A row in the data inventory: what personal data is stored, where, and on what lawful basis. */
    data class PrivacyInventoryEntry(
        val id: String,
        val domain: String,
        val table: String,
        val column: String?,
        val dataCategory: String,
        val pii: Boolean,
        val retentionDays: Int,
        val lawfulBasis: String,
        val createdAt: String?,
        val updatedAt: String?,
    )

    /** A DSAR (data subject access request): export / correction / deletion / restrict. */
    data class PrivacyRequest(
        val id: String,
        val type: String, // export | correction | deletion | restrict
        val subjectUid: String?,
        val subjectEmail: String?,
        val status: String, // pending | completed | rejected | cancelled
        val createdAt: String?,
        val resolvedAt: String?,
        val resolvedBy: String?,
        val note: String?,
    )

    /** Current user's consent / preferences. */
    data class PrivacyConsent(
        val marketing: Boolean,
        val analytics: Boolean,
        val profileSharing: Boolean,
        val essential: Boolean,
        val updatedAt: String?,
    )

    /** One sensitive-data access audit log entry. */
    data class PrivacyAccessAuditEntry(
        val id: String,
        val actor: String?,
        val target: String?,
        val domain: String?,
        val action: String?,
        val recordType: String?,
        val recordId: String?,
        val timestamp: String?,
    )

    /** Secret rotation registry entry (GET /api/admin/security/secrets). */
    data class SecuritySecret(
        val id: String,
        val name: String,
        val secretType: String?,
        val rotatedAt: String?,
        val nextRotationAt: String?,
        val rotatedBy: String?,
        val status: String?,
        val note: String?,
    )

    /** Security header / cookie setting (GET/POST /api/admin/security/headers). */
    data class SecurityHeader(
        val id: String?,
        val name: String,
        val value: String,
        val appliesTo: String?, // "header" | "cookie"
        val createdAt: String?,
        val updatedAt: String?,
    )

    /** Security incident record (GET/POST /api/admin/security/incidents). */
    data class SecurityIncident(
        val id: String?,
        val title: String,
        val severity: String?,
        val status: String?,
        val description: String?,
        val resolutionNote: String?,
        val reportedAt: String?,
        val resolvedAt: String?,
        val reportedBy: String?,
    )

    /** Credential revocation result (POST /api/admin/security/credential-revoke). */
    data class CredentialRevocation(
        val userId: String,
        val credentialType: String,
        val reason: String?,
        val scope: String?,
        val revokedAt: String?,
        val revokedBy: String?,
        val status: String?,
    )

    /** Audit log retention policy (GET/POST /api/admin/security/audit-retention). */
    data class AuditRetentionPolicy(
        val id: String?,
        val logType: String,
        val retentionDays: Int,
        val archiveBeforeDelete: Boolean,
        val createdAt: String?,
        val updatedAt: String?,
    )
}
