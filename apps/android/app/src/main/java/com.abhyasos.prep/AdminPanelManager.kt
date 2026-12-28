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
    private const val PHP_BASE_URL = "https://abhyasos.dpdns.org"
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
            FirebaseCommunityStore.publishLiveMegaTest(context, fields)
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
            FirebaseCommunityStore.closeActiveLiveMegaTest(context)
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
            FirebaseCommunityStore.publishBroadcastNotice(context, cleanTitle, cleanMsg, active)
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
                conn.use {
                    val code = it.responseCode
                    if (code !in 200..299) {
                        val err = readErrorBody(it).take(500)
                        throw IllegalStateException("PHP chapter-full failed ($code): $err")
                    }
                    readBody(it.inputStream)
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
                conn.use {
                    val code = it.responseCode
                    if (code !in 200..299) {
                        val err = readErrorBody(it).take(500)
                        throw IllegalStateException("PHP chapter-full failed ($code): $err")
                    }
                    readBody(it.inputStream)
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
            if (subject.isNotBlank()) params.add("subject=${URLEncoder.encode(subject.trim(), "UTF-8")}")
            if (classId.isNotBlank()) params.add("class=${URLEncoder.encode(classId.trim(), "UTF-8")}")
            if (severity.isNotBlank() && severity != "all") params.add("severity=${URLEncoder.encode(severity.trim(), "UTF-8")}")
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
            if (subject.isNotBlank()) params.add("subject=${URLEncoder.encode(subject.trim(), "UTF-8")}")
            if (classId.isNotBlank()) params.add("class=${URLEncoder.encode(classId.trim(), "UTF-8")}")
            if (status.isNotBlank() && status != "all") params.add("status=${URLEncoder.encode(status.trim(), "UTF-8")}")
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
                if (snapshotId.isNotBlank()) put("snapshotId", snapshotId.trim())
                if (target.isNotBlank()) put("target", target.trim().lowercase(Locale.US))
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
            if (target.isNotBlank() && target != "all") {
                params.add("target=${URLEncoder.encode(target.trim(), "UTF-8")}")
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
            if (subject.isNotBlank()) params.add("subject=${URLEncoder.encode(subject.trim(), "UTF-8")}")
            if (classId.isNotBlank()) params.add("class=${URLEncoder.encode(classId.trim(), "UTF-8")}")
            if (tier.isNotBlank()) params.add("tier=${URLEncoder.encode(tier.trim(), "UTF-8")}")
            if (difficulty.isNotBlank()) params.add("difficulty=${URLEncoder.encode(difficulty.trim(), "UTF-8")}")
            if (qaIssue.isNotBlank() && qaIssue != "all") params.add("qaIssue=${URLEncoder.encode(qaIssue.trim(), "UTF-8")}")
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
                if (comment.isNotBlank()) put("comment", comment.trim())
                if (changeSummary.isNotBlank()) put("changeSummary", changeSummary.trim())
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
                if (comment.isNotBlank()) put("comment", comment.trim())
                if (changeSummary.isNotBlank()) put("changeSummary", changeSummary.trim())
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
            .takeIf { it.isNotBlank() }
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

    data class ThemeTokenEntry(val group: String, val key: String, val value: String)
    data class ThemeTokens(val tokens: List<ThemeTokenEntry>)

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
}
