package com.abhyasos.prep

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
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
import java.net.URLEncoder
import java.util.Locale

/**
 * Firestore REST manager for the in-app Admin Panel plus scoped student/public
 * app_config and uninstall-lock helpers. Admin operations strictly verify
 * GoogleSignInManager.isAdmin(context).
 */
object AdminPanelManager {
    // New content status support
    private val ALLOWED_CONTENT_STATUSES = setOf("draft", "in-review", "approved", "published", "scheduled", "archived", "trash")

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

    private const val TAG = "AdminPanel"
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
    private const val PREF_QUESTION_OVERRIDES = "admin_question_overrides_v1"
    private const val PREF_AUTH_SETTINGS = "app_config_auth_settings_v1"
    private const val PREF_ADMIN_LAST_ACTIVITY = "admin_last_activity_ms"
    private const val PREF_ADMIN_REAUTH_AT = "admin_reauth_at_ms"
    private val SAFE_COLLECTION_REGEX = Regex("^[a-zA-Z0-9_-]{1,64}$")
    private val SAFE_DOC_PATH_REGEX = Regex("^[a-zA-Z0-9_/-]{3,160}$")
    private val PUBLIC_APP_CONFIG_DOCS = setOf(
        "auth_settings",
        "update_router",
        "view_as_policy",
        "firebase_rules_meta",
        "feature_controls"
    )

    // PHP CMS host (same single config source as the portal edge-content fetch
    // in MainActivityWebView.isAllowedEdgeContentUrl: abhyasos.dpdns.org).
    internal const val PHP_BASE_URL = "https://abhyasos.dpdns.org"
    private val SAFE_CLASS_SUBJECT_REGEX = Regex("^[a-zA-Z0-9_-]{1,64}$")

    fun getLocalQuestionOverridesJson(context: Context): String {
        return AppPreferences.prefs(context).getString(PREF_QUESTION_OVERRIDES, "{}").orEmpty().ifBlank { "{}" }
    }

    fun getLocalAuthSettingsJson(context: Context): String {
        return AppPreferences.prefs(context).getString(PREF_AUTH_SETTINGS, "{}").orEmpty().ifBlank { "{}" }
    }

    private fun cacheAuthSettingsLocally(context: Context, settings: JSONObject) {
        if (settings.length() == 0) return
        AppPreferences.prefs(context).edit().putString(PREF_AUTH_SETTINGS, settings.toString()).apply()
    }

    private fun baseUrl(): String = AdminPanelFirestoreHelpers.baseUrl()

    private val SAFE_UID_REGEX = Regex("^[a-zA-Z0-9_-]{1,128}$")

    suspend fun fetchDashboardData(context: Context): Result<String> = withContext(Dispatchers.IO) {
        // Sub-phase 4.4: reuse the in-memory dashboard cache within the TTL
        // window to avoid repeated Firestore reads on every open.
        val now = System.currentTimeMillis()
        dashboardCache?.takeIf { now - it.fetchedAtMs < DASHBOARD_CACHE_TTL_MS }?.let {
            return@withContext Result.success(it.data)
        }

        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val users = AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/users", token, 50)
                .map { AdminPanelFirestoreHelpers.redactUserRecordSecrets(it) }
            val crashes = AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/crash_reports", token, 30)
            val activeLiveEvent = AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/community_config/active_live_event", token)
            val broadcastNotice = AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/community_config/broadcast_notice", token)
            val overrides = AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/question_overrides", token, 2000)
            cacheOverridesLocally(context, overrides)
            val questionBankDocs = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/question_bank", token, 2000)
            }.getOrDefault(emptyList())
            val uninstallRequests = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/uninstall_requests", token, 50)
            }.getOrDefault(emptyList())
            val customRoles = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/custom_roles", token, 50)
            }.getOrDefault(emptyList())
            val authSettings = runCatching {
                AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/app_config/auth_settings", token)
            }.getOrNull()
            if (authSettings != null && authSettings.length() > 0) {
                cacheAuthSettingsLocally(context, authSettings)
            }
            val viewAsPolicy = runCatching {
                AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/app_config/view_as_policy", token)
            }.getOrNull()
            val featureControls = runCatching {
                AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/app_config/feature_controls", token)
            }.getOrNull()
            if (featureControls != null && featureControls.length() > 0) {
                AppPreferences.setFeatureControlsJson(context, featureControls.toString())
            }
            val updateRouter = runCatching {
                AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/app_config/update_router", token)
            }.getOrNull()
            if (updateRouter != null && updateRouter.length() > 0) {
                AppPreferences.setUpdateRouterJson(context, updateRouter.toString())
            }
            val auditLogs = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/admin_audit", token, 50)
                    .sortedByDescending { it.optString("timestampIso", "") }
                    .take(50)
            }.getOrDefault(emptyList())
            val deletionRequests = runCatching {
                AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/data_deletion_requests", token, 50)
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
                put("activeLiveEvent", activeLiveEvent ?: JSONObject.NULL)
                put("broadcastNotice", broadcastNotice ?: JSONObject.NULL)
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

    suspend fun inspectStudentVault(context: Context, targetUid: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanUid = targetUid.trim()
            if (!SAFE_UID_REGEX.matches(cleanUid)) {
                throw IllegalArgumentException("Invalid student UID")
            }

            val rawProfile = AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/users/$cleanUid", token) ?: JSONObject()
            val privacyDoc = runCatching {
                AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/users/$cleanUid/vault_state/privacy", token)
            }.getOrNull()
            val consentGranted = rawProfile.optBoolean("diagnosticConsent", false) ||
                (privacyDoc?.optBoolean("diagnosticConsent", false) == true)
            val anonTag = AdminPanelFirestoreHelpers.anonymizedStudentTag(cleanUid)
            val cleanProfile = AdminPanelFirestoreHelpers.redactUserRecordSecrets(rawProfile)

            if (!consentGranted) {
                val anonProfile = JSONObject().apply {
                    put("name", "Student ($anonTag)")
                    put("email", "Hidden (student consent not active)")
                    put("district", "Redacted")
                    put("role", cleanProfile.optString("role", "student"))
                    put("storageMode", cleanProfile.optString("storageMode", "local_fallback"))
                    put("diagnosticConsent", false)
                }
                val summaryDoc = runCatching {
                    AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/users/$cleanUid/vault_state/summary", token)
                }.getOrNull() ?: JSONObject()
                val anonSummary = JSONObject().apply {
                    put("xp", summaryDoc.optInt("xp", 0))
                    put("streak", summaryDoc.optInt("streak", 0))
                    put("completedCount", summaryDoc.optInt("completedCount", 0))
                    put("testCount", summaryDoc.optInt("testCount", 0))
                    put("bookmarkCount", summaryDoc.optInt("bookmarkCount", 0))
                }
                val out = JSONObject().apply {
                    put("uid", anonTag)
                    put("anonymizedId", anonTag)
                    put("anonymized", true)
                    put("consentGranted", false)
                    put("profile", anonProfile)
                    put("summary", anonSummary)
                    put("testHistory", JSONArray())
                    put("completedChaptersCount", summaryDoc.optInt("completedCount", 0))
                    put("bookmarksCount", summaryDoc.optInt("bookmarkCount", 0))
                }.toString()
                return@withContext Result.success(out)
            }

            val summary = AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/users/$cleanUid/vault_state/summary", token) ?: JSONObject()
            val tests = AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/users/$cleanUid/test_history", token, 20)
            val chapters = AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/users/$cleanUid/chapter_progress", token, 100)
            val bookmarks = AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/users/$cleanUid/bookmarks", token, 40)

            val out = JSONObject().apply {
                put("uid", cleanUid)
                put("anonymizedId", anonTag)
                put("anonymized", false)
                put("consentGranted", true)
                put("profile", cleanProfile)
                put("summary", summary)
                put("testHistory", JSONArray(tests))
                put("completedChaptersCount", chapters.size)
                put("bookmarksCount", bookmarks.size)
            }.toString()
            Result.success(out)
        } catch (ex: Exception) {
            Log.e(TAG, "inspectStudentVault failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun updateUserRole(context: Context, targetUid: String, newRole: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanUid = targetUid.trim()
            val cleanRole = newRole.trim().lowercase()
            if (cleanUid.isBlank()) throw IllegalArgumentException("Invalid UID")
            val allowedRoles = setOf("student", "topper", "tutor", "mentor", "tester", "admin")
            val isCustomRole = cleanRole.startsWith("custom:") && cleanRole.length in 8..48
            if (cleanRole !in allowedRoles && !isCustomRole) {
                throw IllegalArgumentException("Invalid role: $cleanRole")
            }
            if (cleanUid == adminUid && cleanRole != "admin") {
                throw IllegalStateException("Aap apna khud ka admin role nahi hata sakte.")
            }

            val existingUser = runCatching { AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/users/$cleanUid", token) }.getOrNull()
            val beforeRole = existingUser?.optString("role", "student").orEmpty().ifBlank { "student" }
            val existingStats = existingUser?.optJSONObject("topperStats") ?: JSONObject()
            val avgScore = existingStats.optDouble("avgScore", 0.0)
            val streakDays = existingStats.optInt("streakDays", 1).coerceAtLeast(1)
            val badgeUnlocked = cleanRole == "topper" || existingStats.optBoolean("badgeUnlocked", false)

            val topperStatsObj = JSONObject()
                .put("avgScore", avgScore)
                .put("streakDays", streakDays)
                .put("badgeUnlocked", badgeUnlocked)
            val fields = JSONObject()
                .put("role", cleanRole)
                .put("topperStats", topperStatsObj)
            AdminPanelFirestoreHelpers.commitDoc("users/$cleanUid", token, fields, listOf("role", "topperStats", "updatedAt"))

            // Mirror role change to zero-PII district_roster & topper_showcase (matches web adminInspectorService)
            runCatching {
                AdminPanelFirestoreHelpers.commitDoc(
                    "district_roster/$cleanUid",
                    token,
                    JSONObject().put("role", cleanRole),
                    listOf("role", "updatedAt"),
                )
            }
            if (cleanRole == "topper") {
                runCatching {
                    val showcaseFields = JSONObject()
                        .put("uid", cleanUid)
                        .put("name", existingUser?.optString("name", "Topper").orEmpty().ifBlank { "Topper" })
                        .put("district", existingUser?.optString("district", "Patna").orEmpty().ifBlank { "Patna" })
                        .put("state", existingUser?.optString("state", "Bihar").orEmpty().ifBlank { "Bihar" })
                        .put("avgScore", avgScore)
                        .put("streakDays", streakDays)
                        .put("badgeUnlocked", true)
                        .put("role", "topper")
                    AdminPanelFirestoreHelpers.commitDoc(
                        "topper_showcase/$cleanUid",
                        token,
                        showcaseFields,
                        listOf("uid", "name", "district", "state", "avgScore", "streakDays", "badgeUnlocked", "role", "updatedAt"),
                    )
                }
            } else if (beforeRole == "topper") {
                runCatching {
                    AdminPanelFirestoreHelpers.commitDoc(
                        "topper_showcase/$cleanUid",
                        token,
                        JSONObject().put("badgeUnlocked", false).put("role", cleanRole),
                        listOf("badgeUnlocked", "role", "updatedAt"),
                    )
                }
            }

            AdminPanelFirestoreHelpers.writeAdminAuditEntry(
                context = context,
                token = token,
                adminUid = adminUid,
                action = "role_change",
                target = "users/$cleanUid",
                before = beforeRole,
                after = cleanRole,
            )
            Result.success(Unit)
        } catch (ex: Exception) {
            Log.e(TAG, "updateUserRole failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun setFeatureGrant(
        context: Context,
        targetUid: String,
        featureId: String,
        mode: String,
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanUid = targetUid.trim()
            val cleanFeat = featureId.trim()
            val cleanMode = mode.trim().lowercase()
            if (cleanUid.isBlank() || cleanFeat.isBlank()) {
                throw IllegalArgumentException("Invalid UID or featureId")
            }
            val currentMap = runCatching {
                JSONObject(AppPreferences.getFeatureGrantsJson(context, cleanUid))
            }.getOrDefault(JSONObject())
            val docPath = "users/$cleanUid/feature_grants/$cleanFeat"
            if (cleanMode == "default") {
                val conn = (URL("${baseUrl()}/$docPath").openConnection() as HttpURLConnection).apply {
                    requestMethod = "DELETE"
                    setRequestProperty("Authorization", "Bearer $token")
                    connectTimeout = 8000
                    readTimeout = 8000
                }
                try {
                    val code = conn.responseCode
                    if (code !in 200..299 && code != 404) {
                        throw IllegalStateException("Firestore delete failed ($code)")
                    }
                } finally {
                    conn.disconnect()
                }
                currentMap.remove(cleanFeat)
            } else {
                val enabled = cleanMode == "on"
                val nowIso = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US).apply {
                    timeZone = java.util.TimeZone.getTimeZone("UTC")
                }.format(java.util.Date())
                val fields = JSONObject()
                    .put("enabled", enabled)
                    .put("grantedBy", adminUid)
                val bodyFields = AdminPanelFirestoreHelpers.encodeFields(fields)
                    .put("grantedAt", JSONObject().put("timestampValue", nowIso))
                    .put("updatedAt", JSONObject().put("timestampValue", nowIso))
                val conn = (URL("${baseUrl()}/$docPath").openConnection() as HttpURLConnection).apply {
                    requestMethod = "PATCH"
                    setRequestProperty("Authorization", "Bearer $token")
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                    connectTimeout = 8000
                    readTimeout = 8000
                    doOutput = true
                }
                try {
                    OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use {
                        it.write(JSONObject().put("fields", bodyFields).toString())
                    }
                    val code = conn.responseCode
                    if (code !in 200..299) {
                        throw IllegalStateException("Firestore grant write failed ($code)")
                    }
                } finally {
                    conn.disconnect()
                }
                currentMap.put(
                    cleanFeat,
                    JSONObject()
                        .put("featureId", cleanFeat)
                        .put("enabled", enabled)
                        .put("grantedBy", adminUid)
                        .put("grantedAtIso", nowIso),
                )
            }
            val updatedJson = currentMap.toString()
            AppPreferences.setFeatureGrantsJson(context, cleanUid, updatedJson)
            AdminPanelFirestoreHelpers.writeAdminAuditEntry(
                context = context,
                token = token,
                adminUid = adminUid,
                action = if (cleanMode == "on") "feature_grant" else "feature_revoke",
                target = docPath,
                before = "previous",
                after = cleanMode,
            )
            Result.success(updatedJson)
        } catch (ex: Exception) {
            Log.e(TAG, "setFeatureGrant failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun updateCrashStatus(context: Context, reportId: String, status: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanId = reportId.trim()
            val cleanStatus = if (status == "resolved") "resolved" else "open"
            if (cleanId.isBlank()) throw IllegalArgumentException("Invalid report ID")

            val fields = JSONObject().put("status", cleanStatus)
            AdminPanelFirestoreHelpers.commitDoc("crash_reports/$cleanId", token, fields, listOf("status", "updatedAt"))
            Result.success(Unit)
        } catch (ex: Exception) {
            Log.e(TAG, "updateCrashStatus failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun publishLiveTest(
        context: Context,
        title: String,
        subjectId: String,
        pattern: String,
        durationMinutes: Int
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanTitle = title.trim().take(140).ifBlank { "AbhyasOS Live Mega Test" }
            val cleanSub = subjectId.trim().lowercase().take(32).ifBlank { "biology" }
            val cleanPattern = pattern.trim().take(32).ifBlank { "70m" }
            val dur = durationMinutes.coerceIn(5, 195)
            val id = "live_${System.currentTimeMillis()}"
            val fields = JSONObject()
                .put("id", id)
                .put("title", cleanTitle)
                .put("subject_id", cleanSub)
                .put("pattern", cleanPattern)
                .put("duration_minutes", dur)
                .put("is_active", true)
            AdminPanelFirestoreHelpers.commitDoc(
                "community_config/active_live_event",
                token,
                fields,
                listOf("id", "title", "subject_id", "pattern", "duration_minutes", "is_active", "updatedAt")
            )
            // Keep local cache in sync without issuing a second Firestore overwrite that drops fields.
            AppPreferences.saveCachedLiveEventJson(context.applicationContext, fields.toString())
            Result.success(Unit)
        } catch (ex: Exception) {
            Log.e(TAG, "publishLiveTest failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun endLiveTest(context: Context, @Suppress("UNUSED_PARAMETER") testId: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val fields = JSONObject().put("is_active", false)
            AdminPanelFirestoreHelpers.commitDoc(
                "community_config/active_live_event",
                token,
                fields,
                listOf("is_active", "updatedAt")
            )
            AppPreferences.saveCachedLiveEventJson(context.applicationContext, "{}")
            Result.success(Unit)
        } catch (ex: Exception) {
            Log.e(TAG, "endLiveTest failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun publishBroadcastNotice(
        context: Context,
        title: String,
        message: String,
        active: Boolean
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanTitle = title.trim().take(140)
            val cleanMsg = message.trim().take(500)
            val id = "bc_${System.currentTimeMillis()}"
            val fields = JSONObject()
                .put("id", id)
                .put("title", cleanTitle)
                .put("message", cleanMsg)
                .put("is_active", active)
            AdminPanelFirestoreHelpers.commitDoc(
                "community_config/broadcast_notice",
                token,
                fields,
                listOf("id", "title", "message", "is_active", "updatedAt")
            )
            AppPreferences.saveCachedBroadcastNoticeJson(
                context.applicationContext,
                if (active) fields.toString() else "{}"
            )
            Result.success(Unit)
        } catch (ex: Exception) {
            Log.e(TAG, "publishBroadcastNotice failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun saveQuestionOverride(context: Context, payloadJson: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val data = JSONObject(payloadJson)
            val subjectId = data.optString("subjectId").trim().lowercase()
            val questionId = data.optString("questionId").trim()
            if (subjectId.isBlank() || questionId.isBlank()) {
                throw IllegalArgumentException("subjectId aur questionId zaroori hain.")
            }
            val safeDocId = "${subjectId}__${questionId}".replace(Regex("[^a-zA-Z0-9_-]"), "_").take(100)
            val fields = JSONObject().apply {
                put("subjectId", subjectId)
                put("questionId", questionId)
                put("chapterId", data.optInt("chapterId", 1))
                put("question", data.optString("question"))
                put("optionsJson", data.optJSONArray("options")?.toString() ?: "[]")
                put("correctIndex", data.optInt("correctIndex", 0))
                put("explanation", data.optString("explanation"))
                put("isCustom", data.optBoolean("isCustom", false))
            }
            AdminPanelFirestoreHelpers.commitDoc(
                "question_overrides/$safeDocId",
                token,
                fields,
                listOf("subjectId", "questionId", "chapterId", "question", "optionsJson", "correctIndex", "explanation", "isCustom", "updatedAt")
            )
            val root = runCatching { JSONObject(getLocalQuestionOverridesJson(context)) }.getOrDefault(JSONObject())
            val subObj = root.optJSONObject(subjectId) ?: JSONObject()
            subObj.put(questionId, fields)
            root.put(subjectId, subObj)
            val rootStr = root.toString()
            AppPreferences.prefs(context).edit().putString(PREF_QUESTION_OVERRIDES, rootStr).apply()
            Result.success(rootStr)
        } catch (ex: Exception) {
            Log.e(TAG, "saveQuestionOverride failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun fetchChapterNotes(
        context: Context,
        classId: String,
        subjectId: String,
        chapterId: Int
    ): Result<String> = withContext(Dispatchers.IO) {
        val cleanClass = classId.trim().lowercase(Locale.US)
        val cleanSubject = subjectId.trim().lowercase(Locale.US)
        val cleanChapterId = chapterId.coerceIn(1, 200)
        try {
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val query = "class=${URLEncoder.encode(cleanClass, "UTF-8")}" +
                "&subject=${URLEncoder.encode(cleanSubject, "UTF-8")}" +
                "&chapterId=$cleanChapterId"
            // Phase 8.2: retry transient network failures with backoff, then fall
            // back to the locally cached chapter so it opens offline.
            val text = fetchWithRetry(3, 800) {
                val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-full?$query").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    setRequestProperty("Authorization", "Bearer $token")
                    connectTimeout = 15000
                    readTimeout = 15000
                }
                try {
                    val code = conn.responseCode
                    if (code !in 200..299) {
                        val err = readErrorBody(conn).take(500)
                        throw IllegalStateException("PHP chapter-full failed ($code): $err")
                    }
                    readBody(conn.inputStream)
                } finally {
                    conn.disconnect()
                }
            }
            val root = JSONObject(text)
            val chapter = root.optJSONObject("chapter") ?: JSONObject()
            val out = JSONObject().apply {
                put("ok", true)
                put("op", "fetch")
                put("file", root.optString("file", ""))
                put("class", cleanClass)
                put("subject", cleanSubject)
                put("chapterId", chapter.optInt("id", cleanChapterId))
                put("titleEnglish", chapter.optString("titleEnglish", ""))
                put("titleHindi", chapter.optString("titleHindi", ""))
                put("overview", chapter.optString("overview", ""))
                put("fullNotesHtml", chapter.optString("fullNotesHtml", ""))
                put("fullNotesHtmlEn", chapter.optString("fullNotesHtmlEn", ""))
                put("status", chapter.optString("publishStatus", chapter.optString("status", "published")))
                put("publishAt", chapter.optString("publishAt", ""))
                put("version", chapter.optInt("version", 0))
                put("revisionId", chapter.optString("revisionId", ""))
                put("updatedAt", chapter.optString("updatedAt", ""))
            }
            cacheChapterOffline(context, cleanClass, cleanSubject, cleanChapterId, out.toString())
            Result.success(out.toString())
        } catch (ex: Exception) {
            Log.e(TAG, "fetchChapterNotes failed", ex)
            // Offline fallback: serve the last successfully cached chapter.
            getCachedChapterOffline(context, cleanClass, cleanSubject, cleanChapterId)?.let {
                return@withContext Result.success(it)
            } ?: Result.failure(ex)
        }
    }

    /**
     * Fetch only content status (and optional publishAt) for a chapter.
     */
    suspend fun fetchContentStatus(context: Context, classId: String, subjectId: String, chapterId: Int): Result<ContentStatusResponse> = withContext(Dispatchers.IO) {
        val cleanClass = classId.trim().lowercase(Locale.US)
        val cleanSubject = subjectId.trim().lowercase(Locale.US)
        val cleanChapterId = chapterId.coerceIn(1, 200)
        try {
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val query = "class=${URLEncoder.encode(cleanClass, "UTF-8")}" +
                "&subject=${URLEncoder.encode(cleanSubject, "UTF-8")}" +
                "&chapterId=$cleanChapterId"
            val text = fetchWithRetry(3, 800) {
                val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-full?$query").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    setRequestProperty("Authorization", "Bearer $token")
                    connectTimeout = 15000
                    readTimeout = 15000
                }
                try {
                    val code = conn.responseCode
                    if (code !in 200..299) {
                        val err = readErrorBody(conn).take(500)
                        throw IllegalStateException("PHP chapter-full failed ($code): $err")
                    }
                    readBody(conn.inputStream)
                } finally {
                    conn.disconnect()
                }
            }
            val root = JSONObject(text)
            val chapter = root.optJSONObject("chapter") ?: JSONObject()
            val status = chapter.optString("publishStatus", chapter.optString("status", "published"))
            val publishAt = chapter.optString("publishAt", null)
            Result.success(ContentStatusResponse(
                status = status,
                publishAt = if (publishAt.isNullOrBlank()) null else publishAt,
                classId = cleanClass,
                subjectId = cleanSubject,
                chapterId = chapter.optInt("id", cleanChapterId),
                titleEnglish = chapter.optString("titleEnglish", ""),
                titleHindi = chapter.optString("titleHindi", ""),
                overview = chapter.optString("overview", ""),
                fullNotesHtml = chapter.optString("fullNotesHtml", ""),
                fullNotesHtmlEn = chapter.optString("fullNotesHtmlEn", ""),
                version = chapter.optInt("version", 0),
                revisionId = chapter.optString("revisionId", ""),
                updatedAt = chapter.optString("updatedAt", "")
            ))
        } catch (ex: Exception) {
            Log.e(TAG, "fetchContentStatus failed", ex)
            // Offline fallback: rebuild ContentStatusResponse from cached chapter JSON.
            getCachedChapterOffline(context, cleanClass, cleanSubject, cleanChapterId)?.let { cached ->
                val root = runCatching { JSONObject(cached) }.getOrDefault(JSONObject())
                Result.success(ContentStatusResponse(
                    status = root.optString("status", "published"),
                    publishAt = root.optString("publishAt", "").takeIf { it.isNotBlank() },
                    classId = cleanClass,
                    subjectId = cleanSubject,
                    chapterId = root.optInt("chapterId", cleanChapterId),
                    titleEnglish = root.optString("titleEnglish", ""),
                    titleHindi = root.optString("titleHindi", ""),
                    overview = root.optString("overview", ""),
                    fullNotesHtml = root.optString("fullNotesHtml", ""),
                    fullNotesHtmlEn = root.optString("fullNotesHtmlEn", ""),
                    version = root.optInt("version", 0),
                    revisionId = root.optString("revisionId", ""),
                    updatedAt = root.optString("updatedAt", "")
                ))
            } ?: Result.failure(ex)
        }
    }

    /**
     * Run automated content-quality checks over all chapter JSONs on the PHP
     * backend (GET /api/admin/content/checks). Returns the raw JSON report
     * string, or a failure on error/unauthorized.
     */
    suspend fun fetchContentChecks(
        context: Context,
        subject: String? = null,
        classId: String? = null,
        severity: String? = null,
        page: Int = 1,
        limit: Int = 50
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val params = mutableListOf<String>()
            if (!subject.isNullOrBlank()) params.add("subject=${URLEncoder.encode(subject.trim(), "UTF-8")}")
            if (!classId.isNullOrBlank()) params.add("class=${URLEncoder.encode(classId.trim(), "UTF-8")}")
            if (!severity.isNullOrBlank() && severity != "all") params.add("severity=${URLEncoder.encode(severity.trim(), "UTF-8")}")
            params.add("page=$page")
            params.add("limit=$limit")
            val query = params.joinToString("&")
            val conn = (URL("$PHP_BASE_URL/api/admin/content/checks?$query").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 60000
                readTimeout = 120000
            }
            try {
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP content checks failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "fetchContentChecks failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Fetch bilingual completeness / missing-field report (GET /api/admin/content/bilingual-report).
     * Query params: subject, class, status, missing, page, limit. Returns the raw JSON report string.
     */
    suspend fun fetchContentBilingualReport(
        context: Context,
        subject: String? = null,
        classId: String? = null,
        status: String? = null,
        missingOnly: Boolean = false,
        page: Int = 1,
        limit: Int = 50
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val params = mutableListOf<String>()
            if (!subject.isNullOrBlank()) params.add("subject=${URLEncoder.encode(subject.trim(), "UTF-8")}")
            if (!classId.isNullOrBlank()) params.add("class=${URLEncoder.encode(classId.trim(), "UTF-8")}")
            if (!status.isNullOrBlank() && status != "all") params.add("status=${URLEncoder.encode(status.trim(), "UTF-8")}")
            if (missingOnly) params.add("missing=1")
            params.add("page=$page")
            params.add("limit=$limit")
            val query = params.joinToString("&")
            val conn = (URL("$PHP_BASE_URL/api/admin/content/bilingual-report?$query").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 60000
                readTimeout = 120000
            }
            try {
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP bilingual report failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "fetchContentBilingualReport failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Dry-run a CSV/JSON import (POST /api/admin/content/import-dry-run).
     * Body: { source:'csv'|'json', data, target:'chapters'|'mcqs'|'notices',
     *        class?, subject?, chapterId?, duplicateStrategy?, dryRun:1 }
     * Returns row-level validation without writing anything.
     */
    suspend fun contentImportDryRun(
        context: Context,
        source: String,
        target: String,
        data: Any,
        classId: String = "class12",
        subject: String = "physics",
        chapterId: Int = 1,
        duplicateStrategy: String = "skip",
        citation: String = "",
        syllabusVersion: String = "",
        lastVerified: String = ""
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanSource = source.trim().lowercase(Locale.US)
            if (cleanSource !in setOf("csv", "json")) {
                throw IllegalArgumentException("Invalid source: $source (use csv or json)")
            }
            val cleanTarget = target.trim().lowercase(Locale.US)
            if (cleanTarget !in setOf("chapters", "mcqs", "notices")) {
                throw IllegalArgumentException("Invalid target: $target (use chapters, mcqs, or notices)")
            }
            val body = JSONObject().apply {
                put("source", cleanSource)
                put("target", cleanTarget)
                put("class", classId.trim().lowercase(Locale.US))
                put("subject", subject.trim().lowercase(Locale.US))
                put("chapterId", chapterId.coerceIn(1, 200))
                put("duplicateStrategy", duplicateStrategy.trim().lowercase(Locale.US))
                if (citation.isNotBlank()) put("citation", citation.trim())
                if (syllabusVersion.isNotBlank()) put("syllabusVersion", syllabusVersion.trim())
                if (lastVerified.isNotBlank()) put("lastVerified", lastVerified.trim())
                put("data", data)
                put("dryRun", 1)
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/import-dry-run").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 30000
                readTimeout = 120000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP import dry-run failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "contentImportDryRun failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Execute a CSV/JSON import (POST /api/admin/content/import).
     * Same body as dry-run but without dryRun. Writes data and records a rollback snapshot.
     */
    suspend fun contentImport(
        context: Context,
        source: String,
        target: String,
        data: Any,
        classId: String = "class12",
        subject: String = "physics",
        chapterId: Int = 1,
        duplicateStrategy: String = "skip",
        citation: String = "",
        syllabusVersion: String = "",
        lastVerified: String = ""
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanSource = source.trim().lowercase(Locale.US)
            if (cleanSource !in setOf("csv", "json")) {
                throw IllegalArgumentException("Invalid source: $source (use csv or json)")
            }
            val cleanTarget = target.trim().lowercase(Locale.US)
            if (cleanTarget !in setOf("chapters", "mcqs", "notices")) {
                throw IllegalArgumentException("Invalid target: $target (use chapters, mcqs, or notices)")
            }
            val body = JSONObject().apply {
                put("source", cleanSource)
                put("target", cleanTarget)
                put("class", classId.trim().lowercase(Locale.US))
                put("subject", subject.trim().lowercase(Locale.US))
                put("chapterId", chapterId.coerceIn(1, 200))
                put("duplicateStrategy", duplicateStrategy.trim().lowercase(Locale.US))
                if (citation.isNotBlank()) put("citation", citation.trim())
                if (syllabusVersion.isNotBlank()) put("syllabusVersion", syllabusVersion.trim())
                if (lastVerified.isNotBlank()) put("lastVerified", lastVerified.trim())
                put("data", data)
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/import").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 30000
                readTimeout = 120000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP import failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "contentImport failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Rollback an import to its recorded revision snapshot (POST /api/admin/content/import-rollback).
     * Body: { snapshotId?: string, target?: 'chapters'|'mcqs'|'notices' }
     */
    suspend fun contentImportRollback(
        context: Context,
        snapshotId: String? = null,
        target: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val body = JSONObject().apply {
                if (snapshotId?.isNotBlank() == true) put("snapshotId", snapshotId?.trim() ?: "")
                if (target?.isNotBlank() == true) put("target", target?.trim()?.lowercase(Locale.US) ?: "")
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/import-rollback").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 30000
                readTimeout = 120000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP import rollback failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "contentImportRollback failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Fetch import provenance / history (GET /api/admin/content/provenance).
     * Query: ?target=chapters|mcqs|notices
     */
    suspend fun contentProvenance(
        context: Context,
        target: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val params = mutableListOf<String>()
            if (target?.isNotBlank() == true && target != "all") {
                params.add("target=${URLEncoder.encode(target?.trim() ?: "", "UTF-8")}")
            }
            val query = params.joinToString("&")
            val conn = (URL("$PHP_BASE_URL/api/admin/content/provenance?$query").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 30000
                readTimeout = 60000
            }
            try {
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP provenance failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "contentProvenance failed", ex)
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

    /**
     * Fetch MCQ QA report (GET /api/admin/content/mcqs/qa-report).
     * Query params: subject, class, tier, difficulty, qaIssue, page, limit.
     * Gated by mcqs.qa_report capability on the PHP side.
     */
    suspend fun fetchMcqQaReport(
        context: Context,
        subject: String? = null,
        classId: String? = null,
        tier: String? = null,
        difficulty: String? = null,
        qaIssue: String? = null,
        page: Int = 1,
        limit: Int = 50
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val params = mutableListOf<String>()
            if (subject?.isNotBlank() == true) params.add("subject=${URLEncoder.encode(subject?.trim() ?: "", "UTF-8")}")
            if (classId?.isNotBlank() == true) params.add("class=${URLEncoder.encode(classId?.trim() ?: "", "UTF-8")}")
            if (tier?.isNotBlank() == true) params.add("tier=${URLEncoder.encode(tier?.trim() ?: "", "UTF-8")}")
            if (difficulty?.isNotBlank() == true) params.add("difficulty=${URLEncoder.encode(difficulty?.trim() ?: "", "UTF-8")}")
            if (qaIssue?.isNotBlank() == true && qaIssue != "all") params.add("qaIssue=${URLEncoder.encode(qaIssue?.trim() ?: "", "UTF-8")}")
            params.add("page=$page")
            params.add("limit=$limit")
            val query = params.joinToString("&")
            val conn = (URL("$PHP_BASE_URL/api/admin/content/mcqs/qa-report?$query").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 60000
                readTimeout = 120000
            }
            try {
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP mcq qa-report failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "fetchMcqQaReport failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Approve/reject/flag an individual MCQ (POST /api/admin/content/mcqs/qa-action).
     * Body: { class, subject, chapterId, mcqId, action:'approve'|'reject'|'flag', comment?, changeSummary? }
     * Gated by mcqs.qa_review capability on the PHP side.
     */
    suspend fun mcqQaAction(
        context: Context,
        classId: String,
        subjectId: String,
        chapterId: Int,
        mcqId: String,
        action: String,
        comment: String? = null,
        changeSummary: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanClass = classId.trim().lowercase(Locale.US)
            val cleanSubject = subjectId.trim().lowercase(Locale.US)
            val cleanChapterId = chapterId.coerceIn(1, 200)
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            val cleanAction = action.trim().lowercase(Locale.US)
            if (cleanAction !in setOf("approve", "reject", "flag")) {
                throw IllegalArgumentException("Invalid QA action: $action")
            }
            val body = JSONObject().apply {
                put("class", cleanClass)
                put("subject", cleanSubject)
                put("chapterId", cleanChapterId)
                put("mcqId", mcqId.trim())
                put("action", cleanAction)
                if (comment?.isNotBlank() == true) put("comment", comment?.trim() ?: "")
                if (changeSummary?.isNotBlank() == true) put("changeSummary", changeSummary?.trim() ?: "")
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/mcqs/qa-action").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 20000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP mcq qa-action failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "mcqQaAction failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun saveChapterNotes(context: Context, payloadJson: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val data = JSONObject(payloadJson)
            val cleanClass = data.optString("class", "class12").trim().lowercase(Locale.US)
            val cleanSubject = data.optString("subject", "physics").trim().lowercase(Locale.US)
            val cleanChapterId = data.optInt("chapterId", 1).coerceIn(1, 200)
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            val cleanStatus = data.optString("status", "published").trim().lowercase(Locale.US)
            if (cleanStatus !in setOf("draft", "published")) {
                throw IllegalArgumentException("Invalid status: $cleanStatus")
            }
            val body = JSONObject().apply {
                put("class", cleanClass)
                put("subject", cleanSubject)
                put("chapterId", cleanChapterId)
                put("titleEnglish", data.optString("titleEnglish", "").take(500))
                put("titleHindi", data.optString("titleHindi", "").take(500))
                put("overview", data.optString("overview", "").take(5000))
                put("fullNotesHtml", data.optString("fullNotesHtml", ""))
                put("fullNotesHtmlEn", data.optString("fullNotesHtmlEn", ""))
                put("status", cleanStatus)
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-notes").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 20000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = readErrorBody(conn).take(500)
                    throw IllegalStateException("PHP chapter-notes save failed ($code): $err")
                }
                val text = readBody(conn.inputStream)
                val root = runCatching { JSONObject(text) }.getOrDefault(JSONObject())
                val out = JSONObject().apply {
                    put("ok", true)
                    put("op", "save")
                    put("file", root.optString("file", ""))
                    put("class", cleanClass)
                    put("subject", cleanSubject)
                    put("chapterId", cleanChapterId)
                    put("status", root.optString("status", cleanStatus))
                    put("version", root.optInt("version", 0))
                    put("revisionId", root.optString("revisionId", ""))
                }
                Result.success(out.toString())
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "saveChapterNotes failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Update content status (and optional publishAt) for a chapter.
     */
    suspend fun updateContentStatus(
        context: Context,
        classId: String,
        subjectId: String,
        chapterId: Int,
        newStatus: String,
        publishAt: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanClass = classId.trim().lowercase(Locale.US)
            val cleanSubject = subjectId.trim().lowercase(Locale.US)
            val cleanChapterId = chapterId.coerceIn(1, 200)
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            val cleanStatus = newStatus.trim().lowercase(Locale.US)
            if (cleanStatus !in ALLOWED_CONTENT_STATUSES) {
                throw IllegalArgumentException("Invalid status: $cleanStatus")
            }
            val body = JSONObject().apply {
                put("class", cleanClass)
                put("subject", cleanSubject)
                put("chapterId", cleanChapterId)
                put("status", cleanStatus)
                if (!publishAt.isNullOrBlank()) {
                    put("publishAt", publishAt.trim())
                }
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-notes").openConnection() as HttpURLConnection).apply {
                requestMethod = "PATCH"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 20000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = readErrorBody(conn).take(500)
                    throw IllegalStateException("PHP chapter-notes status update failed ($code): $err")
                }
                Result.success(Unit)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "updateContentStatus failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Phase 7.2 — Review workflow: assign a reviewer to a chapter via POST /api/admin/content/chapter-review.
     * Body: { class, subject, chapterId, action: 'assign_reviewer', reviewerId, reviewerName }
     */
    suspend fun assignReviewer(
        context: Context,
        classId: String,
        subjectId: String,
        chapterId: Int,
        reviewerId: String,
        reviewerName: String
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanClass = classId.trim().lowercase(Locale.US)
            val cleanSubject = subjectId.trim().lowercase(Locale.US)
            val cleanChapterId = chapterId.coerceIn(1, 200)
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            val body = JSONObject().apply {
                put("class", cleanClass)
                put("subject", cleanSubject)
                put("chapterId", cleanChapterId)
                put("action", "assign_reviewer")
                put("reviewerId", reviewerId.trim())
                put("reviewerName", reviewerName.trim())
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-review").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 20000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP assign_reviewer failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "assignReviewer failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Phase 7.2 — Review workflow: add a review comment via POST /api/admin/content/chapter-review.
     * Body: { class, subject, chapterId, action: 'add_comment', comment, reviewerId }
     */
    suspend fun addReviewComment(
        context: Context,
        classId: String,
        subjectId: String,
        chapterId: Int,
        comment: String,
        reviewerId: String
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanClass = classId.trim().lowercase(Locale.US)
            val cleanSubject = subjectId.trim().lowercase(Locale.US)
            val cleanChapterId = chapterId.coerceIn(1, 200)
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            val body = JSONObject().apply {
                put("class", cleanClass)
                put("subject", cleanSubject)
                put("chapterId", cleanChapterId)
                put("action", "add_comment")
                put("comment", comment.trim())
                put("reviewerId", reviewerId.trim())
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-review").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 20000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP add_review_comment failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "addReviewComment failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Phase 7.2 — Review workflow: transition chapter status via POST /api/admin/content/chapter-review.
     * Body: { class, subject, chapterId, action: 'transition', status, comment?, changeSummary? }
     */
    suspend fun transitionReview(
        context: Context,
        classId: String,
        subjectId: String,
        chapterId: Int,
        newStatus: String,
        comment: String? = null,
        changeSummary: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanClass = classId.trim().lowercase(Locale.US)
            val cleanSubject = subjectId.trim().lowercase(Locale.US)
            val cleanChapterId = chapterId.coerceIn(1, 200)
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            val cleanStatus = newStatus.trim().lowercase(Locale.US)
            if (cleanStatus !in ALLOWED_CONTENT_STATUSES) {
                throw IllegalArgumentException("Invalid status: $cleanStatus")
            }
            val body = JSONObject().apply {
                put("class", cleanClass)
                put("subject", cleanSubject)
                put("chapterId", cleanChapterId)
                put("action", "transition")
                put("status", cleanStatus)
                if (comment?.isNotBlank() == true) put("comment", comment?.trim() ?: "")
                if (changeSummary?.isNotBlank() == true) put("changeSummary", changeSummary?.trim() ?: "")
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-review").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 20000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP transition_review failed ($code): ${text.take(500)}")
                }
                Result.success(Unit)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "transitionReview failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Phase 7.2 — Review workflow: schedule chapter publish via POST /api/admin/content/chapter-review.
     * Body: { class, subject, chapterId, action: 'schedule_publish', publishAt }
     */
    suspend fun schedulePublishReview(
        context: Context,
        classId: String,
        subjectId: String,
        chapterId: Int,
        publishAt: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanClass = classId.trim().lowercase(Locale.US)
            val cleanSubject = subjectId.trim().lowercase(Locale.US)
            val cleanChapterId = chapterId.coerceIn(1, 200)
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            if (publishAt.isBlank()) throw IllegalArgumentException("publishAt is required.")
            val body = JSONObject().apply {
                put("class", cleanClass)
                put("subject", cleanSubject)
                put("chapterId", cleanChapterId)
                put("action", "schedule_publish")
                put("publishAt", publishAt.trim())
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-review").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 20000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP schedule_publish_review failed ($code): ${text.take(500)}")
                }
                Result.success(Unit)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "schedulePublishReview failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Phase 7.2 — Review workflow: unpublish a chapter via POST /api/admin/content/chapter-review.
     * Body: { class, subject, chapterId, action: 'unpublish', status: 'draft'|'archived' }
     */
    suspend fun unpublishReview(
        context: Context,
        classId: String,
        subjectId: String,
        chapterId: Int,
        targetStatus: String = "draft"
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanClass = classId.trim().lowercase(Locale.US)
            val cleanSubject = subjectId.trim().lowercase(Locale.US)
            val cleanChapterId = chapterId.coerceIn(1, 200)
            if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
                throw IllegalArgumentException("Invalid class or subject.")
            }
            val cleanTarget = targetStatus.trim().lowercase(Locale.US)
            if (cleanTarget != "draft" && cleanTarget != "archived") {
                throw IllegalArgumentException("Invalid unpublish target: $targetStatus")
            }
            val body = JSONObject().apply {
                put("class", cleanClass)
                put("subject", cleanSubject)
                put("chapterId", cleanChapterId)
                put("action", "unpublish")
                put("status", cleanTarget)
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-review").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 20000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP unpublish_review failed ($code): ${text.take(500)}")
                }
                Result.success(Unit)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "unpublishReview failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Export a full server backup (database, settings, notes/content, media metadata, layout, theme)
     * from the PHP admin tools endpoint. Returns the backup JSON text.
     */
    suspend fun exportBackup(context: Context): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val conn = (URL("$PHP_BASE_URL/api/admin/tools/export").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 30000
                readTimeout = 60000
            }
            try {
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = readErrorBody(conn).take(500)
                    throw IllegalStateException("PHP export backup failed ($code): $err")
                }
                Result.success(readBody(conn.inputStream))
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "exportBackup failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Import / restore a server backup. `backupJson` is the full backup JSON text; `sections`
     * optionally selects which sections to restore (null = all declared sections).
     */
    suspend fun importBackup(
        context: Context,
        backupJson: String,
        sections: List<String>? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val body = org.json.JSONObject().apply {
                put("backup", org.json.JSONObject(backupJson))
                if (sections != null) put("sections", org.json.JSONArray(sections))
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/tools/import").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 30000
                readTimeout = 120000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP import backup failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "importBackup failed", ex)
            Result.failure(ex)
        }
    }

    /** POST a JSON body to a PHP admin endpoint (PHP_BASE_URL + path). */
    suspend fun phpPostJson(context: Context, path: String, body: JSONObject): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val conn = (URL("$PHP_BASE_URL$path").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 15000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP POST $path failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "phpPostJson $path failed", ex)
            Result.failure(ex)
        }
    }

    private fun readBody(stream: InputStream?): String {
        if (stream == null) return ""
        return BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
    }

    private fun readErrorBody(conn: HttpURLConnection): String {
        return runCatching { readBody(conn.errorStream) }.getOrDefault("")
    }

    // Phase 8.2: retry an idempotent network block with exponential backoff.
    // Used for PHP/Firestore GET calls so transient failures (timeout, dropped
    // connection) self-heal instead of surfacing an error to the admin.
    private suspend fun <T> fetchWithRetry(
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
    private fun cacheChapterOffline(context: Context, classId: String, subjectId: String, chapterId: Int, json: String) {
        val editor = AppPreferences.prefs(context).edit()
        editor.putString(offlineChapterKey(classId, subjectId, chapterId), json)
        editor.putLong(offlineChapterTsKey(classId, subjectId, chapterId), System.currentTimeMillis())
        editor.apply()
    }

    /** Read a cached chapter, or null if missing or older than the TTL. */
    private fun getCachedChapterOffline(context: Context, classId: String, subjectId: String, chapterId: Int): String? {
        val ts = AppPreferences.prefs(context).getLong(offlineChapterTsKey(classId, subjectId, chapterId), 0L)
        if (System.currentTimeMillis() - ts > OFFLINE_CHAPTER_TTL_MS) return null
        return AppPreferences.prefs(context).getString(offlineChapterKey(classId, subjectId, chapterId), "")
            ?.takeIf { it.isNotBlank() }
    }

    suspend fun listCollection(
        context: Context,
        collectionName: String,
        limit: Int = 50
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanName = collectionName.trim()
            if (!SAFE_COLLECTION_REGEX.matches(cleanName)) {
                throw IllegalArgumentException("Invalid collection name: $cleanName")
            }
            val safeLimit = limit.coerceIn(1, 200)
            val docs = AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/$cleanName", token, safeLimit)
            val out = JSONObject()
                .put("ok", true)
                .put("collection", cleanName)
                .put("docs", JSONArray(docs))
                .toString()
            Result.success(out)
        } catch (ex: Exception) {
            Log.e(TAG, "listCollection failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun upsertDoc(
        context: Context,
        relDocPath: String,
        dataJson: String
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanPath = relDocPath.trim().trim('/')
            if (cleanPath.contains("..") || !SAFE_DOC_PATH_REGEX.matches(cleanPath)) {
                throw IllegalArgumentException("Invalid document path: $relDocPath")
            }
            val segments = cleanPath.split('/')
            if (segments.size < 2 || segments.size % 2 != 0 || segments.any { it.isBlank() }) {
                throw IllegalArgumentException("Document path must have even non-empty segments: $cleanPath")
            }
            val data = JSONObject(dataJson)
            if (data.length() == 0) {
                throw IllegalArgumentException("Document payload cannot be empty.")
            }
            AdminPanelFirestoreHelpers.patchDoc("${baseUrl()}/$cleanPath", token, data)
            when (cleanPath) {
                "app_config/update_router" -> AppPreferences.setUpdateRouterJson(context, data.toString())
                "app_config/auth_settings" -> cacheAuthSettingsLocally(context, data)
                "app_config/feature_controls" -> {
                    AppPreferences.setFeatureControlsJson(context, data.toString())
                    val gArr = data.optJSONArray("allowedThemes")
                    val afterThemes = if (gArr == null || gArr.length() == 0) "all" else (0 until gArr.length()).joinToString(",") { gArr.optString(it) }
                    AdminPanelFirestoreHelpers.writeAdminAuditEntry(context, token, adminUid, "theme_allowlist", "app_config/feature_controls", "update", "global=$afterThemes")
                }
            }
            val out = JSONObject()
                .put("ok", true)
                .put("path", cleanPath)
                .toString()
            Result.success(out)
        } catch (ex: Exception) {
            Log.e(TAG, "upsertDoc failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun resolveUninstallRequest(
        context: Context,
        targetUid: String,
        approve: Boolean
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val cleanUid = targetUid.trim()
            if (cleanUid.isBlank() || cleanUid.contains("/") || cleanUid.contains("..")) {
                throw IllegalArgumentException("Invalid student UID")
            }
            val status = if (approve) "approved" else "rejected"
            val fields = JSONObject().apply {
                put("status", status)
                put("resolvedBy", adminUid)
                put("resolvedAtMs", System.currentTimeMillis())
            }
            AdminPanelFirestoreHelpers.patchDoc("${baseUrl()}/uninstall_requests/$cleanUid", token, fields)
            AdminPanelFirestoreHelpers.patchDoc("${baseUrl()}/users/$cleanUid/security_control/uninstall_lock", token, fields)
            val out = JSONObject()
                .put("ok", true)
                .put("uid", cleanUid)
                .put("approved", approve)
                .toString()
            Result.success(out)
        } catch (ex: Exception) {
            Log.e(TAG, "resolveUninstallRequest failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun fetchCustomRolesAndPolicy(context: Context): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val roles = AdminPanelFirestoreHelpers.fetchCollection("${baseUrl()}/custom_roles", token, 50)
            val viewAsPolicy = AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/app_config/view_as_policy", token)
            val out = JSONObject()
                .put("ok", true)
                .put("roles", JSONArray(roles))
                .put("viewAsPolicy", viewAsPolicy ?: JSONObject.NULL)
                .toString()
            Result.success(out)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchCustomRolesAndPolicy failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun submitOwnUninstallRequest(context: Context, reason: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val user = GoogleSignInManager.currentUser(context)
                ?: throw IllegalStateException("Pehle sign in karein.")
            val uid = user.uid.trim()
            if (uid.isBlank() || uid.contains("/") || uid.contains("..")) {
                throw IllegalStateException("Valid user UID missing.")
            }
            val token = GoogleSignInManager.ensureFreshIdToken(context)
                ?: throw IllegalStateException("Auth token missing — please sign in again.")
            val cleanReason = reason.trim().take(500).ifBlank { "Uninstall approval requested" }
            val studentName = user.displayName.trim().ifBlank { AppPreferences.getStudentName(context) }
            val fields = JSONObject().apply {
                put("uid", uid)
                put("email", user.email.trim())
                put("studentName", studentName)
                put("reason", cleanReason)
                put("status", "pending")
                put("requestedAtMs", System.currentTimeMillis())
            }
            AdminPanelFirestoreHelpers.patchDoc("${baseUrl()}/uninstall_requests/$uid", token, fields)
            AdminPanelFirestoreHelpers.patchDoc("${baseUrl()}/users/$uid/security_control/uninstall_lock", token, fields)
            Result.success(fields.toString())
        } catch (ex: Exception) {
            Log.e(TAG, "submitOwnUninstallRequest failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun fetchOwnUninstallLock(context: Context): Result<String> = withContext(Dispatchers.IO) {
        try {
            val user = GoogleSignInManager.currentUser(context)
                ?: throw IllegalStateException("Pehle sign in karein.")
            val uid = user.uid.trim()
            if (uid.isBlank() || uid.contains("/") || uid.contains("..")) {
                throw IllegalStateException("Valid user UID missing.")
            }
            val token = GoogleSignInManager.ensureFreshIdToken(context)
                ?: throw IllegalStateException("Auth token missing — please sign in again.")
            val doc = AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/users/$uid/security_control/uninstall_lock", token)
                ?: AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/uninstall_requests/$uid", token)
                ?: JSONObject().put("uid", uid).put("status", "none")
            if (!doc.has("uid")) doc.put("uid", uid)
            if (!doc.has("status")) doc.put("status", "none")
            Result.success(doc.toString())
        } catch (ex: Exception) {
            Log.e(TAG, "fetchOwnUninstallLock failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun fetchAppConfigPublic(context: Context, docId: String): Result<String> = withContext(Dispatchers.IO) {
        val cleanDocId = docId.trim()
        if (cleanDocId !in PUBLIC_APP_CONFIG_DOCS) {
            return@withContext Result.failure(IllegalArgumentException("Invalid app_config docId: $cleanDocId"))
        }
        try {
            val token: String? = try {
                GoogleSignInManager.ensureFreshIdToken(context)
            } catch (ex: Exception) {
                Log.w(TAG, "fetchAppConfigPublic token refresh failed, continuing unauthenticated: ${ex.message}")
                null
            }
            val doc = AdminPanelFirestoreHelpers.fetchDoc("${baseUrl()}/app_config/$cleanDocId", token)
            if (doc != null && doc.length() > 0) {
                when (cleanDocId) {
                    "update_router" -> AppPreferences.setUpdateRouterJson(context, doc.toString())
                    "auth_settings" -> cacheAuthSettingsLocally(context, doc)
                }
                return@withContext Result.success(doc.toString())
            }
            val cachedFallback = cachedAppConfigFallback(context, cleanDocId)
            Result.success(cachedFallback ?: "{}")
        } catch (ex: Exception) {
            Log.e(TAG, "fetchAppConfigPublic failed for $cleanDocId", ex)
            val cachedFallback = cachedAppConfigFallback(context, cleanDocId)
            if (cachedFallback != null) {
                Result.success(cachedFallback)
            } else {
                Result.failure(ex)
            }
        }
    }

    private fun cachedAppConfigFallback(context: Context, docId: String): String? {
        return when (docId) {
            "update_router" -> AppPreferences.getUpdateRouterJson(context).trim().takeIf { it.isNotBlank() }
            "auth_settings" -> getLocalAuthSettingsJson(context).trim().takeIf { it.isNotBlank() && it != "{}" }
            else -> null
        }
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

    suspend fun saveBuilderLayout(context: Context, payloadJson: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val conn = (URL("$PHP_BASE_URL/api/v1/builder").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                doOutput = true
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                conn.outputStream.use { it.write(payloadJson.toByteArray(Charsets.UTF_8)) }
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = readErrorBody(conn).take(500)
                    throw IllegalStateException("PHP builder save failed ($code): $err")
                }
                Result.success(readBody(conn.inputStream))
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "saveBuilderLayout failed", ex)
            Result.failure(ex)
        }
    }

    // Sub-phase 5.6 — Consistent rendering (server layout fetch)

    suspend fun getBuilderLayout(context: Context): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val conn = (URL("$PHP_BASE_URL/api/v1/builder").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = readErrorBody(conn).take(500)
                    throw IllegalStateException("PHP builder layout fetch failed ($code): $err")
                }
                Result.success(readBody(conn.inputStream))
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "getBuilderLayout failed", ex)
            Result.failure(ex)
        }
    }

    // Sub-phase 5.5 — Templates

    suspend fun getBuilderTemplates(context: Context): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val conn = (URL("$PHP_BASE_URL/api/v1/builder/templates").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = readErrorBody(conn).take(500)
                    throw IllegalStateException("PHP builder templates failed ($code): $err")
                }
                Result.success(readBody(conn.inputStream))
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "getBuilderTemplates failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun saveBuilderTemplate(context: Context, name: String, category: String, layoutJson: String, description: String = ""): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val body = JSONObject().apply {
                put("name", name)
                put("category", category)
                put("layout", JSONObject(layoutJson))
                put("description", description)
            }
            val conn = (URL("$PHP_BASE_URL/api/v1/builder/template/save").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                doOutput = true
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = readErrorBody(conn).take(500)
                    throw IllegalStateException("PHP builder template save failed ($code): $err")
                }
                Result.success(readBody(conn.inputStream))
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "saveBuilderTemplate failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun deleteBuilderTemplate(context: Context, templateId: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val body = JSONObject().apply {
                put("templateId", templateId)
            }
            val conn = (URL("$PHP_BASE_URL/api/v1/builder/template/delete").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                doOutput = true
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = readErrorBody(conn).take(500)
                    throw IllegalStateException("PHP builder template delete failed ($code): $err")
                }
                Result.success(readBody(conn.inputStream))
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "deleteBuilderTemplate failed", ex)
            Result.failure(ex)
        }
    }

    data class ThemeTokenEntry(val group: String, val key: String, val value: String)
    data class ThemeTokens(val tokens: List<ThemeTokenEntry>)
    data class HealthCheck(val name: String, val status: String, val latencyMs: Int, val detail: String? = null)
    data class HealthResponse(val ok: Boolean, val checkedAt: String, val requestId: String, val checks: List<HealthCheck>)

    private fun phpV1Request(token: String, path: String, method: String = "GET", jsonBody: String? = null): String {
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

    suspend fun fetchThemeTokens(context: Context): Result<ThemeTokens> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val raw = phpV1Request(token, "/api/v1/theme/tokens")
            val json = JSONObject(raw)
            val list = mutableListOf<ThemeTokenEntry>()
            val arr = json.optJSONArray("tokens")
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(ThemeTokenEntry(o.optString("group"), o.optString("key"), o.optString("value")))
                }
            } else {
                val groups = json.optJSONObject("groups")
                if (groups != null) {
                    val gKeys = groups.keys()
                    while (gKeys.hasNext()) {
                        val g = gKeys.next()
                        val obj = groups.optJSONObject(g) ?: continue
                        val tKeys = obj.keys()
                        while (tKeys.hasNext()) {
                            val k = tKeys.next()
                            list.add(ThemeTokenEntry(g, k, obj.optString(k)))
                        }
                    }
                }
            }
            Result.success(ThemeTokens(list))
        } catch (ex: Exception) {
            Log.e(TAG, "fetchThemeTokens failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun fetchThemeTokensDraft(context: Context): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            Result.success(phpV1Request(token, "/api/v1/theme/tokens/draft"))
        } catch (ex: Exception) {
            Log.e(TAG, "fetchThemeTokensDraft failed", ex)
            Result.failure(ex)
        }
    }

    /** Phase 10.1: GET /api/v1/health — system health/readiness status. */
    suspend fun fetchSystemHealth(context: Context): Result<HealthResponse> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val raw = try {
                phpV1Request(token, "/api/v1/health")
            } catch (e: Exception) {
                if (e.message?.contains("(404)") == true || e.message?.contains("Endpoint not available") == true) {
                    phpV1Request(token, "/api/health")
                } else {
                    throw e
                }
            }
            val json = org.json.JSONObject(raw)
            val ok = json.optBoolean("ok", false)
            val checkedAt = json.optString("checkedAt", "")
            val requestId = json.optString("requestId", "")
            val checks = mutableListOf<HealthCheck>()
            val arr = json.optJSONArray("checks")
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    checks.add(HealthCheck(
                        name = o.optString("name", ""),
                        status = o.optString("status", "down"),
                        latencyMs = o.optInt("latencyMs", -1),
                        detail = o.optString("detail").takeIf { it.isNotBlank() }
                    ))
                }
            } else if (json.has("service") || json.has("php")) {
                val svc = json.optString("service", "abhyasos-php")
                val phpVer = json.optString("php", "")
                checks.add(HealthCheck(
                    name = svc,
                    status = if (ok) "ok" else "down",
                    latencyMs = -1,
                    detail = if (phpVer.isNotBlank()) "PHP $phpVer" else null
                ))
            }
            Result.success(HealthResponse(ok, checkedAt, requestId, checks))
        } catch (ex: Exception) {
            Log.e(TAG, "fetchSystemHealth failed", ex)
            Result.failure(ex)
        }
    }

    data class JobStatus(val name: String, val status: String, val lastRun: String?, val lastFinished: String?, val retries: Int, val lastError: String?, val nextRun: String?, val alert: String?)
    data class JobStatusResponse(val ok: Boolean, val jobs: List<JobStatus>)

    /** Phase 10.3: GET /api/v1/jobs — job visibility with alerts. */
    suspend fun fetchJobStatus(context: Context): Result<JobStatusResponse> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val raw = phpV1Request(token, "/api/v1/jobs")
            val json = org.json.JSONObject(raw)
            val ok = json.optBoolean("ok", false)
            val jobs = mutableListOf<JobStatus>()
            val arr = json.optJSONArray("jobs")
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    jobs.add(JobStatus(
                        name = o.optString("name", ""),
                        status = o.optString("status", ""),
                        lastRun = o.optString("lastRun").takeIf { it.isNotBlank() },
                        lastFinished = o.optString("lastFinished").takeIf { it.isNotBlank() },
                        retries = o.optInt("retries", 0),
                        lastError = o.optString("lastError").takeIf { it.isNotBlank() },
                        nextRun = o.optString("nextRun").takeIf { it.isNotBlank() },
                        alert = o.optString("alert").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(JobStatusResponse(ok, jobs))
        } catch (ex: Exception) {
            Log.e(TAG, "fetchJobStatus failed", ex)
            Result.failure(ex)
        }
    }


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

    /** Phase 10.4: GET /api/v1/backup/status — last backup status (admin only). */
    suspend fun fetchBackupStatus(context: Context): Result<BackupStatusResponse> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val raw = phpV1Request(token, "/api/v1/backup/status")
            val json = org.json.JSONObject(raw)
            val ok = json.optBoolean("ok", false)
            val backup = json.optJSONObject("backup")
            val status = if (backup != null) backup.optString("status", "never_run") else "never_run"
            val path = backup.optString("path").takeIf { it.isNotBlank() }
            val sizeBytes = if (backup != null && !backup.isNull("size_bytes")) backup.optLong("size_bytes") else null
            val lastTime = backup.optString("last_time").takeIf { it.isNotBlank() }
            val encrypted = if (backup != null && !backup.isNull("encrypted")) backup.optBoolean("encrypted", false) else null
            val integrityCheck = backup.optString("integrity_check").takeIf { it.isNotBlank() }
            val recoveryTimeMs = if (backup != null && !backup.isNull("recovery_time_ms")) backup.optInt("recovery_time_ms") else null
            val outcome = backup.optString("outcome").takeIf { it.isNotBlank() }
            Result.success(BackupStatusResponse(ok, status, path, sizeBytes, lastTime, encrypted, integrityCheck, recoveryTimeMs, outcome))
        } catch (ex: Exception) {
            Log.e(TAG, "fetchBackupStatus failed", ex)
            Result.failure(ex)
        }
    }

    /** Phase 10.4: POST /api/v1/backup/trigger — trigger an on-demand DB backup (admin only). */
    suspend fun triggerBackup(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            phpV1Request(token, "/api/v1/backup/trigger", "POST", "{}")
            Result.success(Unit)
        } catch (ex: Exception) {
            Log.e(TAG, "triggerBackup failed", ex)
            Result.failure(ex)
        }
    }

    /** Phase 6.2/6.6: POST /api/v1/theme/tokens/publish — publish theme tokens (and pending CSS draft). */
    suspend fun publishThemeTokens(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            phpV1Request(token, "/api/v1/theme/tokens/publish", "POST", "{}")
            Result.success(Unit)
        } catch (ex: Exception) {
            Log.e(TAG, "publishThemeTokens failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun resetThemeTokensDraft(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            phpV1Request(token, "/api/v1/theme/tokens/reset-draft", "POST", "{}")
            Result.success(Unit)
        } catch (ex: Exception) {
            Log.e(TAG, "resetThemeTokensDraft failed", ex)
            Result.failure(ex)
        }
    }

    /**
     * Fetch the custom CSS (Phase 6.6) via GET /api/v1/theme/css.
     *
     * Returns the raw CSS string (draft when one exists on the server, else
     * the published theme_custom_css, else ""). Read-only on Android for now —
     * editing happens in the web admin (Custom CSS panel).
     *
     * Phase 6.7: the published variant of this CSS is what the portal emits
     * (views/layout.php <style id="abhyasos-theme-custom-css">) and what the
     * builder preview applies to its canvas; pass "?published=1" on the PHP
     * endpoint to skip drafts when a published-only view is needed. Raw CSS
     * is not applied to native Android views — it is display-only here, by
     * design (see ThemePreviewActivity KDoc).
     */
    suspend fun fetchThemeCss(context: Context): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val raw = phpV1Request(token, "/api/v1/theme/css")
            val json = JSONObject(raw)
            Result.success(json.optString("css", ""))
        } catch (ex: Exception) {
            Log.e(TAG, "fetchThemeCss failed", ex)
            Result.failure(ex)
        }
    }

    // ==================== Phase 9.1 — Staff account protection (PHP panel) ====================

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

    /** List the logged-in staff user's active sessions/devices (GET /api/admin/staff/sessions). */
    suspend fun fetchStaffSessions(context: Context): Result<List<StaffSession>> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val conn = (URL("$PHP_BASE_URL/api/admin/staff/sessions").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP staff sessions failed ($code): ${text.take(500)}")
                }
                val json = JSONObject(text)
                val arr = json.optJSONArray("sessions")
                val list = mutableListOf<StaffSession>()
                if (arr != null) {
                    for (i in 0 until arr.length()) {
                        val o = arr.optJSONObject(i) ?: continue
                        list.add(StaffSession(
                            id = o.optString("id", ""),
                            deviceName = o.optString("device_name", ""),
                            userAgent = o.optString("user_agent", ""),
                            ipHash = o.optString("ip_hash", ""),
                            isCurrent = o.optBoolean("is_current", false),
                            lastSeenAt = o.optString("last_seen_at").takeIf { it.isNotBlank() },
                            createdAt = o.optString("created_at").takeIf { it.isNotBlank() },
                            expiresAt = o.optString("expires_at").takeIf { it.isNotBlank() },
                            revokedAt = o.optString("revoked_at").takeIf { it.isNotBlank() },
                        ))
                    }
                }
                Result.success(list)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "fetchStaffSessions failed", ex)
            Result.failure(ex)
        }
    }

    /** Revoke a specific session or all other sessions (POST /api/admin/staff/sessions/revoke). */
    suspend fun revokeStaffSession(
        context: Context,
        sessionId: String? = null,
        revokeAllOthers: Boolean = false
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val body = JSONObject().apply {
                if (revokeAllOthers) put("revokeAllOthers", true)
                else if (sessionId?.isNotBlank() == true) put("sessionId", sessionId)
                else throw IllegalArgumentException("sessionId or revokeAllOthers required")
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/staff/sessions/revoke").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 15000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP revoke session failed ($code): ${text.take(500)}")
                }
                Result.success(Unit)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "revokeStaffSession failed", ex)
            Result.failure(ex)
        }
    }

    /** Get MFA enrollment state (GET /api/admin/staff/mfa). */
    suspend fun fetchStaffMfa(context: Context): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val conn = (URL("$PHP_BASE_URL/api/admin/staff/mfa").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP staff mfa failed ($code): ${text.take(500)}")
                }
                val json = JSONObject(text)
                val mfa = json.optJSONObject("mfa")
                Result.success(mfa?.optBoolean("enabled", false) ?: false)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "fetchStaffMfa failed", ex)
            Result.failure(ex)
        }
    }

    /** Enable/disable MFA (POST /api/admin/staff/mfa/toggle). */
    suspend fun toggleStaffMfa(context: Context, enable: Boolean): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val body = JSONObject().apply { put("enable", enable); put("method", "totp") }
            val conn = (URL("$PHP_BASE_URL/api/admin/staff/mfa/toggle").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 15000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP toggle mfa failed ($code): ${text.take(500)}")
                }
                Result.success(Unit)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "toggleStaffMfa failed", ex)
            Result.failure(ex)
        }
    }

    /** List login alerts (GET /api/admin/staff/alerts). */
    suspend fun fetchStaffLoginAlerts(context: Context): Result<List<LoginAlert>> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val conn = (URL("$PHP_BASE_URL/api/admin/staff/alerts").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP staff alerts failed ($code): ${text.take(500)}")
                }
                val json = JSONObject(text)
                val arr = json.optJSONArray("alerts")
                val list = mutableListOf<LoginAlert>()
                if (arr != null) {
                    for (i in 0 until arr.length()) {
                        val o = arr.optJSONObject(i) ?: continue
                        list.add(LoginAlert(
                            id = o.optString("id", ""),
                            event = o.optString("event", ""),
                            deviceName = o.optString("device_name").takeIf { it.isNotBlank() },
                            userAgent = o.optString("user_agent").takeIf { it.isNotBlank() },
                            ipHash = o.optString("ip_hash").takeIf { it.isNotBlank() },
                            occurredAt = o.optString("occurred_at").takeIf { it.isNotBlank() },
                            acknowledged = o.optBoolean("acknowledged", false),
                        ))
                    }
                }
                Result.success(list)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "fetchStaffLoginAlerts failed", ex)
            Result.failure(ex)
        }
    }

    /** Acknowledge a login alert (POST /api/admin/staff/alerts/ack). */
    suspend fun ackStaffLoginAlert(context: Context, alertId: Int): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val body = JSONObject().apply { put("alertId", alertId) }
            val conn = (URL("$PHP_BASE_URL/api/admin/staff/alerts/ack").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 15000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP ack alert failed ($code): ${text.take(500)}")
                }
                Result.success(Unit)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "ackStaffLoginAlert failed", ex)
            Result.failure(ex)
        }
    }

    /** Get idle timeout minutes (GET /api/admin/staff/idle-timeout). */
    suspend fun fetchStaffIdleTimeout(context: Context): Result<Int> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val conn = (URL("$PHP_BASE_URL/api/admin/staff/idle-timeout").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $token")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP idle timeout failed ($code): ${text.take(500)}")
                }
                val json = JSONObject(text)
                Result.success(json.optInt("idleTimeoutMinutes", 30))
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "fetchStaffIdleTimeout failed", ex)
            Result.failure(ex)
        }
    }

    /** Re-authenticate with password before a high-impact action (POST /api/admin/staff/reauth). */
    suspend fun reauthStaff(
        context: Context,
        password: String,
        action: String = "high_impact_action"
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
            val body = JSONObject().apply {
                put("password", password)
                put("action", action)
            }
            val conn = (URL("$PHP_BASE_URL/api/admin/staff/reauth").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 15000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP reauth failed ($code): ${text.take(500)}")
                }
                Result.success(Unit)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "reauthStaff failed", ex)
            Result.failure(ex)
        }
    }

    /** Verify TOTP code after MFA-required login (POST /api/auth/mfa-verify). */
    suspend fun mfaVerify(context: Context, challenge: String, totpCode: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("mfa_challenge", challenge)
                put("totp_code", totpCode)
            }
            val conn = (URL("$PHP_BASE_URL/api/auth/mfa-verify").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 15000
                readTimeout = 15000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
                val code = conn.responseCode
                val text = readBody(if (code in 200..299) conn.inputStream else conn.errorStream)
                if (code !in 200..299) {
                    throw IllegalStateException("PHP mfa-verify failed ($code): ${text.take(500)}")
                }
                Result.success(text)
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.e(TAG, "mfaVerify failed", ex)
            Result.failure(ex)
        }
    }

    // ==================== Phase 9.1 — Android idle timeout & re-auth tracking ====================

    /** Mark the current time as admin activity (call on each admin interaction). */
    fun recordAdminActivity(context: Context) {
        AppPreferences.prefs(context).edit().putLong(PREF_ADMIN_LAST_ACTIVITY, System.currentTimeMillis()).apply()
    }

    /** Record that the admin has just re-authenticated (resets idle + re-auth window). */
    fun markAdminReauth(context: Context) {
        val now = System.currentTimeMillis()
        AppPreferences.prefs(context).edit()
            .putLong(PREF_ADMIN_LAST_ACTIVITY, now)
            .putLong(PREF_ADMIN_REAUTH_AT, now)
            .apply()
    }

    /**
     * Returns true when the admin has been idle longer than the configured timeout
     * (from PHP site_settings admin_idle_timeout_minutes, default 30 min), meaning
     * re-authentication is required before the next high-impact action.
     */
    fun isAdminIdleExceeded(context: Context): Boolean {
        val prefs = AppPreferences.prefs(context)
        val lastActivity = prefs.getLong(PREF_ADMIN_LAST_ACTIVITY, 0L)
        if (lastActivity <= 0L) return false
        val idleMinutes = getAdminIdleTimeoutMinutes(context)
        if (idleMinutes <= 0) return false // disabled
        return (System.currentTimeMillis() - lastActivity) > (idleMinutes.toLong() * 60 * 1000)
    }

    /** Reads admin_idle_timeout_minutes from locally cached auth_settings (default 30). */
    fun getAdminIdleTimeoutMinutes(context: Context): Int {
        val raw = AppPreferences.prefs(context).getString(PREF_AUTH_SETTINGS, "{}").orEmpty()
        return runCatching { JSONObject(raw).optInt("admin_idle_timeout_minutes", 30) }.getOrDefault(30)
    }

    /**
     * Returns a failed Result when idle timeout is exceeded (caller should prompt
     * for re-auth). Otherwise returns success. Call before high-impact actions.
     */
    suspend fun requireAuthIfIdle(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
        if (isAdminIdleExceeded(context)) {
            Result.failure(IllegalStateException("idle_timeout_exceeded"))
        } else {
            Result.success(Unit)
        }
    }

    // ==================== Phase 9.2 — Access reviews (PHP panel) ====================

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
    private suspend fun phpGetJson(context: Context, path: String): Result<String> = withContext(Dispatchers.IO) {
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

    /** List least-privilege role presets (GET /api/admin/access/presets). */
    suspend fun fetchAccessPresets(context: Context): Result<List<AccessPreset>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/access/presets")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("presets")
            val list = mutableListOf<AccessPreset>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    val caps = mutableListOf<String>()
                    val cArr = o.optJSONArray("capabilities")
                    if (cArr != null) {
                        for (j in 0 until cArr.length()) caps.add(cArr.optString(j, ""))
                    }
                    list.add(AccessPreset(
                        roleKey = o.optString("role_key", ""),
                        isPreset = o.optBoolean("is_preset", true),
                        displayName = o.optString("display_name", ""),
                        description = o.optString("description").takeIf { it.isNotBlank() },
                        capabilities = caps,
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchAccessPresets failed", ex)
            Result.failure(ex)
        }
    }

    /** Apply a least-privilege preset to a staff user (POST /api/admin/access/presets/apply). */
    suspend fun applyAccessPreset(
        context: Context,
        userId: String,
        roleKey: String,
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("userId", userId)
                put("role_key", roleKey)
            }
            val res = phpPostJson(context, "/api/admin/access/presets/apply", body)
            res.map { Unit }
        } catch (ex: Exception) {
            Log.e(TAG, "applyAccessPreset failed", ex)
            Result.failure(ex)
        }
    }

    /** List staff users with role grants & temporary expiry (GET /api/admin/access/grants). */
    suspend fun fetchAccessGrants(context: Context): Result<List<AccessGrant>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/access/grants")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("grants")
            val list = mutableListOf<AccessGrant>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    val caps = mutableListOf<String>()
                    val cArr = o.optJSONArray("capabilities")
                    if (cArr != null) {
                        for (j in 0 until cArr.length()) caps.add(cArr.optString(j, ""))
                    }
                    list.add(AccessGrant(
                        id = o.optInt("id", 0),
                        name = o.optString("name").takeIf { it.isNotBlank() },
                        email = o.optString("email").takeIf { it.isNotBlank() },
                        role = o.optString("role", "student"),
                        isBanned = o.optBoolean("is_banned", false),
                        capabilities = caps,
                        isStaff = o.optBoolean("is_staff", false),
                        grantExpiresAt = o.optString("grant_expires_at").takeIf { it.isNotBlank() },
                        grantExpired = o.optBoolean("grant_expired", false),
                        grantGrantedAt = o.optString("grant_granted_at").takeIf { it.isNotBlank() },
                        lastSeenAt = o.optString("last_seen_at").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchAccessGrants failed", ex)
            Result.failure(ex)
        }
    }

    /** Set or clear expiry on a role grant (POST /api/admin/access/grants/expiry). */
    suspend fun setGrantExpiry(
        context: Context,
        userId: String,
        roleKey: String,
        expiresAt: String?,
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("userId", userId)
                put("role_key", roleKey)
                put("expiresAt", expiresAt.orEmpty())
            }
            val res = phpPostJson(context, "/api/admin/access/grants/expiry", body)
            res.map { Unit }
        } catch (ex: Exception) {
            Log.e(TAG, "setGrantExpiry failed", ex)
            Result.failure(ex)
        }
    }

    /** List access review cycles (GET /api/admin/access/reviews). */
    suspend fun fetchAccessReviews(context: Context): Result<List<AccessReview>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/access/reviews")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("reviews")
            val list = mutableListOf<AccessReview>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(AccessReview(
                        id = o.optInt("id", 0),
                        title = o.optString("title", ""),
                        scope = o.optString("scope", "all_staff"),
                        startedBy = o.optInt("started_by", 0),
                        startedByName = o.optString("started_by_name").takeIf { it.isNotBlank() },
                        startedAt = o.optString("started_at").takeIf { it.isNotBlank() },
                        completedAt = o.optString("completed_at").takeIf { it.isNotBlank() },
                        decisionDeadline = o.optString("decision_deadline").takeIf { it.isNotBlank() },
                        status = o.optString("status", "open"),
                        decisionCount = o.optInt("decision_count", 0),
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchAccessReviews failed", ex)
            Result.failure(ex)
        }
    }

    /** Create a new access review cycle (POST /api/admin/access/reviews). */
    suspend fun createAccessReview(
        context: Context,
        title: String,
        scope: String = "all_staff",
    ): Result<Int> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("title", title)
                put("scope", scope)
            }
            val res = phpPostJson(context, "/api/admin/access/reviews", body)
            val json = JSONObject(res.getOrElse { "{}" })
            val id = json.optInt("reviewId", -1)
            if (id <= 0) throw IllegalStateException("Review not created")
            Result.success(id)
        } catch (ex: Exception) {
            Log.e(TAG, "createAccessReview failed", ex)
            Result.failure(ex)
        }
    }

    /** Per-staff decisions for a review cycle (GET /api/admin/access/reviews/{id}/decisions). */
    suspend fun fetchAccessReviewDecisions(
        context: Context,
        reviewId: Int,
    ): Result<Pair<AccessReview, List<AccessReviewDecision>>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/access/reviews/$reviewId/decisions")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val reviewObj = json.optJSONObject("review")
            val review = AccessReview(
                id = reviewObj?.optInt("id", reviewId) ?: reviewId,
                title = reviewObj?.optString("title", "") ?: "",
                scope = reviewObj?.optString("scope", "all_staff") ?: "all_staff",
                startedBy = 0,
                startedByName = null,
                startedAt = null,
                completedAt = null,
                decisionDeadline = null,
                status = reviewObj?.optString("status", "open") ?: "open",
                decisionCount = 0,
            )
            val arr = json.optJSONArray("decisions")
            val list = mutableListOf<AccessReviewDecision>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    val caps = mutableListOf<String>()
                    val cArr = o.optJSONArray("current_capabilities")
                    if (cArr != null) {
                        for (j in 0 until cArr.length()) caps.add(cArr.optString(j, ""))
                    }
                    list.add(AccessReviewDecision(
                        id = o.optInt("id", 0),
                        userId = o.optInt("user_id", 0),
                        name = o.optString("name").takeIf { it.isNotBlank() },
                        email = o.optString("email").takeIf { it.isNotBlank() },
                        currentRole = o.optString("current_role", "student"),
                        currentCapabilities = caps,
                        decidedRole = o.optString("decided_role").takeIf { it.isNotBlank() },
                        decision = o.optString("decision", "defer"),
                        decidedBy = o.optInt("decided_by", 0),
                        decidedAt = o.optString("decided_at").takeIf { it.isNotBlank() },
                        note = o.optString("note").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(review to list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchAccessReviewDecisions failed", ex)
            Result.failure(ex)
        }
    }

    /** Record/review a decision for one staff user (POST /api/admin/access/reviews/{id}/decision). */
    suspend fun recordAccessReviewDecision(
        context: Context,
        reviewId: Int,
        userId: Int,
        decision: String,
        decidedRole: String? = null,
        note: String? = null,
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("userId", userId)
                put("decision", decision)
                if (decidedRole != null) put("decided_role", decidedRole)
                if (note != null) put("note", note)
            }
            val res = phpPostJson(context, "/api/admin/access/reviews/$reviewId/decision", body)
            res.map { Unit }
        } catch (ex: Exception) {
            Log.e(TAG, "recordAccessReviewDecision failed", ex)
            Result.failure(ex)
        }
    }

    /** Complete or cancel a review cycle (POST /api/admin/access/reviews/{id}/complete). */
    suspend fun completeAccessReview(
        context: Context,
        reviewId: Int,
        status: String,
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply { put("status", status) }
            val res = phpPostJson(context, "/api/admin/access/reviews/$reviewId/complete", body)
            res.map { Unit }
        } catch (ex: Exception) {
            Log.e(TAG, "completeAccessReview failed", ex)
            Result.failure(ex)
        }
    }

    // ==================== Phase 9.3 — Privacy operations (PHP panel) ====================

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

    /** List data inventory entries (GET /api/admin/privacy/inventory). */
    suspend fun fetchPrivacyInventory(context: Context): Result<List<PrivacyInventoryEntry>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/privacy/inventory")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("inventory") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
            val list = mutableListOf<PrivacyInventoryEntry>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(PrivacyInventoryEntry(
                        id = o.optString("id", "").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
                        domain = o.optString("domain", ""),
                        table = o.optString("table", ""),
                        column = o.optString("column").takeIf { it.isNotBlank() },
                        dataCategory = o.optString("data_category", o.optString("dataCategory", "")),
                        pii = o.optBoolean("pii", false),
                        retentionDays = o.optInt("retention_days", o.optInt("retentionDays", 0)),
                        lawfulBasis = o.optString("lawful_basis", o.optString("lawfulBasis", "")),
                        createdAt = o.optString("created_at").takeIf { it.isNotBlank() },
                        updatedAt = o.optString("updated_at").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchPrivacyInventory failed", ex)
            Result.failure(ex)
        }
    }

    /** Upsert one inventory entry (POST /api/admin/privacy/inventory). */
    suspend fun savePrivacyInventory(
        context: Context,
        domain: String,
        table: String,
        column: String?,
        dataCategory: String,
        pii: Boolean,
        retentionDays: Int,
        lawfulBasis: String,
        id: String? = null,
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("domain", domain.trim())
                put("table", table.trim())
                if (column?.isNotBlank() == true) put("column", column?.trim() ?: "")
                put("data_category", dataCategory.trim())
                put("pii", pii)
                put("retention_days", retentionDays.coerceAtLeast(0))
                put("lawful_basis", lawfulBasis.trim())
                if (id?.isNotBlank() == true) put("id", id.trim())
            }
            val res = phpPostJson(context, "/api/admin/privacy/inventory", body)
            res.map { Unit }
        } catch (ex: Exception) {
            Log.e(TAG, "savePrivacyInventory failed", ex)
            Result.failure(ex)
        }
    }

    /** List DSAR requests (GET /api/admin/privacy/requests). */
    suspend fun fetchPrivacyRequests(context: Context): Result<List<PrivacyRequest>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/privacy/requests")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("requests") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
            val list = mutableListOf<PrivacyRequest>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(PrivacyRequest(
                        id = o.optString("id", "").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
                        type = o.optString("type", "export"),
                        subjectUid = o.optString("subject_uid").takeIf { it.isNotBlank() },
                        subjectEmail = o.optString("subject_email").takeIf { it.isNotBlank() },
                        status = o.optString("status", "pending"),
                        createdAt = o.optString("created_at").takeIf { it.isNotBlank() },
                        resolvedAt = o.optString("resolved_at").takeIf { it.isNotBlank() },
                        resolvedBy = o.optString("resolved_by").takeIf { it.isNotBlank() },
                        note = o.optString("note").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchPrivacyRequests failed", ex)
            Result.failure(ex)
        }
    }

    /** Create a DSAR request (POST /api/admin/privacy/requests). */
    suspend fun createPrivacyRequest(
        context: Context,
        type: String,
        subjectUid: String?,
        subjectEmail: String?,
        note: String?,
    ): Result<PrivacyRequest> = withContext(Dispatchers.IO) {
        try {
            val cleanType = type.trim().lowercase(Locale.US)
            if (cleanType !in setOf("export", "correction", "deletion", "restrict")) {
                throw IllegalArgumentException("Invalid request type: $type")
            }
            val body = JSONObject().apply {
                put("type", cleanType)
                if (subjectUid?.isNotBlank() == true) put("subject_uid", subjectUid?.trim() ?: "")
                if (subjectEmail?.isNotBlank() == true) put("subject_email", subjectEmail?.trim() ?: "")
                if (note?.isNotBlank() == true) put("note", note?.trim() ?: "")
            }
            val res = phpPostJson(context, "/api/admin/privacy/requests", body)
            val json = JSONObject(res.getOrElse { "{}" })
            val id = json.optString("id").takeIf { it.isNotBlank() }
                ?: json.optString("requestId").takeIf { it.isNotBlank() }
                ?: java.util.UUID.randomUUID().toString()
            Result.success(PrivacyRequest(
                id = id,
                type = cleanType,
                subjectUid = subjectUid?.takeIf { it.isNotBlank() },
                subjectEmail = subjectEmail?.takeIf { it.isNotBlank() },
                status = "pending",
                createdAt = null,
                resolvedAt = null,
                resolvedBy = null,
                note = note?.takeIf { it.isNotBlank() },
            ))
        } catch (ex: Exception) {
            Log.e(TAG, "createPrivacyRequest failed", ex)
            Result.failure(ex)
        }
    }

    /** Resolve a DSAR request (POST /api/admin/privacy/requests/{id}/resolve). */
    suspend fun resolvePrivacyRequest(
        context: Context,
        requestId: String,
        status: String,
        note: String? = null,
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val cleanStatus = status.trim().lowercase(Locale.US)
            if (cleanStatus !in setOf("completed", "rejected", "cancelled")) {
                throw IllegalArgumentException("Invalid status: $status")
            }
            val body = JSONObject().apply {
                put("status", cleanStatus)
                if (!note.isNullOrBlank()) put("note", note.trim())
            }
            val res = phpPostJson(context, "/api/admin/privacy/requests/$requestId/resolve", body)
            res.map { Unit }
        } catch (ex: Exception) {
            Log.e(TAG, "resolvePrivacyRequest failed", ex)
            Result.failure(ex)
        }
    }

    /** Current user's consent / preferences (GET /api/admin/privacy/consent). */
    suspend fun fetchPrivacyConsent(context: Context): Result<PrivacyConsent> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/privacy/consent")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val c = json.optJSONObject("consent") ?: json
            Result.success(PrivacyConsent(
                marketing = c.optBoolean("marketing", false),
                analytics = c.optBoolean("analytics", false),
                profileSharing = c.optBoolean("profile_sharing", c.optBoolean("profileSharing", false)),
                essential = c.optBoolean("essential", true),
                updatedAt = c.optString("updated_at").takeIf { it.isNotBlank() },
            ))
        } catch (ex: Exception) {
            Log.e(TAG, "fetchPrivacyConsent failed", ex)
            Result.failure(ex)
        }
    }

    /** Update current user's consent / preferences (POST /api/admin/privacy/consent). */
    suspend fun savePrivacyConsent(
        context: Context,
        marketing: Boolean,
        analytics: Boolean,
        profileSharing: Boolean,
        essential: Boolean,
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("marketing", marketing)
                put("analytics", analytics)
                put("profile_sharing", profileSharing)
                put("essential", essential)
            }
            val res = phpPostJson(context, "/api/admin/privacy/consent", body)
            res.map { Unit }
        } catch (ex: Exception) {
            Log.e(TAG, "savePrivacyConsent failed", ex)
            Result.failure(ex)
        }
    }

    /** Sensitive-data access audit log (GET /api/admin/privacy/access-audit). */
    suspend fun fetchPrivacyAccessAudit(context: Context): Result<List<PrivacyAccessAuditEntry>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/privacy/access-audit")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("audit") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
            val list = mutableListOf<PrivacyAccessAuditEntry>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(PrivacyAccessAuditEntry(
                        id = o.optString("id", "").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
                        actor = o.optString("actor").takeIf { it.isNotBlank() },
                        target = o.optString("target").takeIf { it.isNotBlank() },
                        domain = o.optString("domain").takeIf { it.isNotBlank() },
                        action = o.optString("action").takeIf { it.isNotBlank() },
                        recordType = o.optString("record_type").takeIf { it.isNotBlank() },
                        recordId = o.optString("record_id").takeIf { it.isNotBlank() },
                        timestamp = o.optString("timestamp").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchPrivacyAccessAudit failed", ex)
            Result.failure(ex)
        }
    }

    // ==================== Phase 9.4 — Secrets & incident readiness (PHP panel) ====================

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

    /** Secret rotation registry — list registered secrets (GET /api/admin/security/secrets). */
    suspend fun fetchSecuritySecrets(context: Context): Result<List<SecuritySecret>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/security/secrets")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("secrets") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
            val list = mutableListOf<SecuritySecret>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(SecuritySecret(
                        id = o.optString("id", "").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
                        name = o.optString("name", ""),
                        secretType = o.optString("secret_type", o.optString("secretType")).takeIf { it.isNotBlank() },
                        rotatedAt = o.optString("rotated_at").takeIf { it.isNotBlank() },
                        nextRotationAt = o.optString("next_rotation_at").takeIf { it.isNotBlank() },
                        rotatedBy = o.optString("rotated_by").takeIf { it.isNotBlank() },
                        status = o.optString("status").takeIf { it.isNotBlank() },
                        note = o.optString("note").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchSecuritySecrets failed", ex)
            Result.failure(ex)
        }
    }

    /** Rotate or register a secret (super_admin only) — POST /api/admin/security/secrets/rotate. */
    suspend fun rotateSecuritySecret(
        context: Context,
        name: String,
        secretType: String? = null,
        note: String? = null,
    ): Result<SecuritySecret> = withContext(Dispatchers.IO) {
        try {
            val cleanName = name.trim()
            if (cleanName.isBlank()) throw IllegalArgumentException("Secret name is required.")
            val body = JSONObject().apply {
                put("name", cleanName)
                if (secretType?.isNotBlank() == true) put("secret_type", secretType?.trim() ?: "")
                if (note?.isNotBlank() == true) put("note", note?.trim() ?: "")
            }
            val res = phpPostJson(context, "/api/admin/security/secrets/rotate", body)
            val json = JSONObject(res.getOrElse { "{}" })
            val s = json.optJSONObject("secret") ?: json
            Result.success(SecuritySecret(
                id = s.optString("id").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
                name = s.optString("name", cleanName),
                secretType = s.optString("secret_type", s.optString("secretType")).takeIf { it.isNotBlank() },
                rotatedAt = s.optString("rotated_at").takeIf { it.isNotBlank() },
                nextRotationAt = s.optString("next_rotation_at").takeIf { it.isNotBlank() },
                rotatedBy = s.optString("rotated_by").takeIf { it.isNotBlank() },
                status = s.optString("status").takeIf { it.isNotBlank() },
                note = s.optString("note").takeIf { it.isNotBlank() },
            ))
        } catch (ex: Exception) {
            Log.e(TAG, "rotateSecuritySecret failed", ex)
            Result.failure(ex)
        }
    }

    /** Security headers / cookie settings — list (GET /api/admin/security/headers). */
    suspend fun fetchSecurityHeaders(context: Context): Result<List<SecurityHeader>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/security/headers")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("headers") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
            val list = mutableListOf<SecurityHeader>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(SecurityHeader(
                        id = o.optString("id").takeIf { it.isNotBlank() },
                        name = o.optString("name", ""),
                        value = o.optString("value", ""),
                        appliesTo = o.optString("applies_to", o.optString("appliesTo")).takeIf { it.isNotBlank() },
                        createdAt = o.optString("created_at").takeIf { it.isNotBlank() },
                        updatedAt = o.optString("updated_at").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchSecurityHeaders failed", ex)
            Result.failure(ex)
        }
    }

    /** Upsert a security header / cookie setting (POST /api/admin/security/headers). */
    suspend fun saveSecurityHeader(
        context: Context,
        name: String,
        value: String,
        appliesTo: String? = null,
    ): Result<SecurityHeader> = withContext(Dispatchers.IO) {
        try {
            val cleanName = name.trim()
            if (cleanName.isBlank()) throw IllegalArgumentException("Header/cookie name is required.")
            val body = JSONObject().apply {
                put("name", cleanName)
                put("value", value.trim())
                if (appliesTo?.isNotBlank() == true) put("applies_to", appliesTo.trim())
            }
            val res = phpPostJson(context, "/api/admin/security/headers", body)
            val json = JSONObject(res.getOrElse { "{}" })
            val h = json.optJSONObject("header") ?: json
            Result.success(SecurityHeader(
                id = h.optString("id").takeIf { it.isNotBlank() },
                name = h.optString("name", cleanName),
                value = h.optString("value", value.trim()),
                appliesTo = h.optString("applies_to", h.optString("appliesTo")).takeIf { it.isNotBlank() },
                createdAt = h.optString("created_at").takeIf { it.isNotBlank() },
                updatedAt = h.optString("updated_at").takeIf { it.isNotBlank() },
            ))
        } catch (ex: Exception) {
            Log.e(TAG, "saveSecurityHeader failed", ex)
            Result.failure(ex)
        }
    }

    /** Incident records — list (GET /api/admin/security/incidents). */
    suspend fun fetchSecurityIncidents(context: Context): Result<List<SecurityIncident>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/security/incidents")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("incidents") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
            val list = mutableListOf<SecurityIncident>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(SecurityIncident(
                        id = o.optString("id").takeIf { it.isNotBlank() },
                        title = o.optString("title", ""),
                        severity = o.optString("severity").takeIf { it.isNotBlank() },
                        status = o.optString("status").takeIf { it.isNotBlank() },
                        description = o.optString("description").takeIf { it.isNotBlank() },
                        resolutionNote = o.optString("resolution_note", o.optString("resolutionNote")).takeIf { it.isNotBlank() },
                        reportedAt = o.optString("reported_at").takeIf { it.isNotBlank() },
                        resolvedAt = o.optString("resolved_at").takeIf { it.isNotBlank() },
                        reportedBy = o.optString("reported_by").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchSecurityIncidents failed", ex)
            Result.failure(ex)
        }
    }

    /** Create or update an incident record (POST /api/admin/security/incidents). */
    suspend fun saveSecurityIncident(
        context: Context,
        title: String,
        severity: String? = null,
        status: String? = null,
        description: String? = null,
        resolutionNote: String? = null,
        id: String? = null,
    ): Result<SecurityIncident> = withContext(Dispatchers.IO) {
        try {
            val cleanTitle = title.trim()
            if (cleanTitle.isBlank()) throw IllegalArgumentException("Incident title is required.")
            val body = JSONObject().apply {
                put("title", cleanTitle)
                if (severity?.isNotBlank() == true) put("severity", severity?.trim() ?: "")
                if (status?.isNotBlank() == true) put("status", status?.trim() ?: "")
                if (description?.isNotBlank() == true) put("description", description?.trim() ?: "")
                if (resolutionNote?.isNotBlank() == true) put("resolution_note", resolutionNote?.trim() ?: "")
                if (id?.isNotBlank() == true) put("id", id.trim())
            }
            val res = phpPostJson(context, "/api/admin/security/incidents", body)
            val json = JSONObject(res.getOrElse { "{}" })
            val inc = json.optJSONObject("incident") ?: json
            Result.success(SecurityIncident(
                id = inc.optString("id").takeIf { it.isNotBlank() },
                title = inc.optString("title", cleanTitle),
                severity = inc.optString("severity").takeIf { it.isNotBlank() },
                status = inc.optString("status").takeIf { it.isNotBlank() },
                description = inc.optString("description").takeIf { it.isNotBlank() },
                resolutionNote = inc.optString("resolution_note", inc.optString("resolutionNote")).takeIf { it.isNotBlank() },
                reportedAt = inc.optString("reported_at").takeIf { it.isNotBlank() },
                resolvedAt = inc.optString("resolved_at").takeIf { it.isNotBlank() },
                reportedBy = inc.optString("reported_by").takeIf { it.isNotBlank() },
            ))
        } catch (ex: Exception) {
            Log.e(TAG, "saveSecurityIncident failed", ex)
            Result.failure(ex)
        }
    }

    /** Revoke credentials for a user (super_admin only) — POST /api/admin/security/credential-revoke. */
    suspend fun revokeCredential(
        context: Context,
        userId: String,
        credentialType: String,
        reason: String? = null,
        scope: String? = null,
    ): Result<CredentialRevocation> = withContext(Dispatchers.IO) {
        try {
            val cleanUid = userId.trim()
            val cleanType = credentialType.trim()
            if (cleanUid.isBlank()) throw IllegalArgumentException("User ID is required.")
            if (cleanType.isBlank()) throw IllegalArgumentException("Credential type is required.")
            val body = JSONObject().apply {
                put("userId", cleanUid)
                put("credential_type", cleanType)
                if (reason?.isNotBlank() == true) put("reason", reason?.trim() ?: "")
                if (scope?.isNotBlank() == true) put("scope", scope?.trim() ?: "")
            }
            val res = phpPostJson(context, "/api/admin/security/credential-revoke", body)
            val json = JSONObject(res.getOrElse { "{}" })
            Result.success(CredentialRevocation(
                userId = cleanUid,
                credentialType = cleanType,
                reason = reason?.takeIf { it.isNotBlank() },
                scope = scope?.takeIf { it.isNotBlank() },
                revokedAt = json.optString("revoked_at").takeIf { it.isNotBlank() },
                revokedBy = json.optString("revoked_by").takeIf { it.isNotBlank() },
                status = json.optString("status").takeIf { it.isNotBlank() },
            ))
        } catch (ex: Exception) {
            Log.e(TAG, "revokeCredential failed", ex)
            Result.failure(ex)
        }
    }

    /** Audit retention policies — list (GET /api/admin/security/audit-retention). */
    suspend fun fetchAuditRetention(context: Context): Result<List<AuditRetentionPolicy>> = withContext(Dispatchers.IO) {
        try {
            val res = phpGetJson(context, "/api/admin/security/audit-retention")
            val text = res.getOrNull() ?: "{}"
            val json = JSONObject(text)
            val arr = json.optJSONArray("policies") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
            val list = mutableListOf<AuditRetentionPolicy>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(AuditRetentionPolicy(
                        id = o.optString("id").takeIf { it.isNotBlank() },
                        logType = o.optString("log_type", o.optString("logType", "")),
                        retentionDays = o.optInt("retention_days", o.optInt("retentionDays", 0)),
                        archiveBeforeDelete = o.optBoolean("archive_before_delete", o.optBoolean("archiveBeforeDelete", false)),
                        createdAt = o.optString("created_at").takeIf { it.isNotBlank() },
                        updatedAt = o.optString("updated_at").takeIf { it.isNotBlank() },
                    ))
                }
            }
            Result.success(list)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchAuditRetention failed", ex)
            Result.failure(ex)
        }
    }

    /** Upsert an audit retention policy (POST /api/admin/security/audit-retention). */
    suspend fun saveAuditRetention(
        context: Context,
        logType: String,
        retentionDays: Int,
        archiveBeforeDelete: Boolean,
        id: String? = null,
    ): Result<AuditRetentionPolicy> = withContext(Dispatchers.IO) {
        try {
            val cleanType = logType.trim()
            if (cleanType.isBlank()) throw IllegalArgumentException("Log type is required.")
            val body = JSONObject().apply {
                put("log_type", cleanType)
                put("retention_days", retentionDays.coerceAtLeast(0))
                put("archive_before_delete", archiveBeforeDelete)
                if (id?.isNotBlank() == true) put("id", id.trim())
            }
            val res = phpPostJson(context, "/api/admin/security/audit-retention", body)
            val json = JSONObject(res.getOrElse { "{}" })
            Result.success(AuditRetentionPolicy(
                id = json.optString("id").takeIf { it.isNotBlank() },
                logType = json.optString("log_type", json.optString("logType", cleanType)),
                retentionDays = json.optInt("retention_days", json.optInt("retentionDays", retentionDays.coerceAtLeast(0))),
                archiveBeforeDelete = json.optBoolean("archive_before_delete", json.optBoolean("archiveBeforeDelete", archiveBeforeDelete)),
                createdAt = json.optString("created_at").takeIf { it.isNotBlank() },
                updatedAt = json.optString("updated_at").takeIf { it.isNotBlank() },
            ))
        } catch (ex: Exception) {
            Log.e(TAG, "saveAuditRetention failed", ex)
            Result.failure(ex)
        }
    }
}
