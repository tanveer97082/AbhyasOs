package com.bseb.revisionnotes

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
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

    private const val TAG = "AdminPanel"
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

    private fun baseUrl(): String {
        val projectId = BuildConfig.FIREBASE_PROJECT_ID.trim()
        return "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents"
    }

    private val SAFE_UID_REGEX = Regex("^[a-zA-Z0-9_-]{1,128}$")

    private fun anonymizedStudentTag(uid: String): String {
        val digest = java.security.MessageDigest.getInstance("SHA-256")
            .digest(uid.toByteArray(Charsets.UTF_8))
        val hex = digest.joinToString("") { "%02X".format(it) }.take(6)
        return "STU-$hex"
    }

    private fun redactUserRecordSecrets(userObj: JSONObject): JSONObject {
        val copy = JSONObject(userObj.toString())
        val rawCfg = copy.optJSONObject("personalFirebaseConfig")
        if (rawCfg != null) {
            val proj = rawCfg.optString("projectId").trim()
            if (proj.isNotBlank()) {
                copy.put("vaultProjectId", proj)
            }
        }
        copy.remove("personalFirebaseConfig")
        return copy
    }

    private suspend fun requireAdminToken(context: Context): Pair<String, String> {
        val user = GoogleSignInManager.currentUser(context)
            ?: throw SecurityException("Admin sign-in required.")
        val uid = user.uid.trim()
        if (!SAFE_UID_REGEX.matches(uid)) {
            throw SecurityException("Invalid admin UID.")
        }
        val token = GoogleSignInManager.ensureFreshIdToken(context)
            ?: throw IllegalStateException("Auth token missing — please sign in again.")
        if (!GoogleSignInManager.isIdTokenEmailVerified(token)) {
            throw SecurityException("Verified admin ID token required.")
        }
        val payload = GoogleSignInManager.decodeIdTokenPayload(token)
        val tokenEmail = payload?.optString("email", "").orEmpty().trim().lowercase()
        val isAllowlisted = tokenEmail.isNotBlank() && GoogleSignInManager.adminEmails().contains(tokenEmail)
        val liveUserDoc = runCatching { fetchDoc("${baseUrl()}/users/$uid", token) }.getOrNull()
        val liveRole = liveUserDoc?.optString("role", "")?.trim()?.lowercase().orEmpty()
        if (liveRole.isNotBlank()) {
            GoogleSignInManager.setCachedUserRole(context, uid, liveRole)
        }
        val confirmedAdmin = (liveRole == "admin" || liveRole == "owner") ||
            (liveRole.isBlank() && isAllowlisted && GoogleSignInManager.isAdmin(context))
        if (!confirmedAdmin) {
            throw SecurityException("Admin access denied.")
        }
        return uid to token
    }

    suspend fun fetchDashboardData(context: Context): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = requireAdminToken(context)
            val users = fetchCollection("${baseUrl()}/users", token, 50).map { redactUserRecordSecrets(it) }
            val crashes = fetchCollection("${baseUrl()}/crash_reports", token, 30)
            val activeLiveEvent = fetchDoc("${baseUrl()}/community_config/active_live_event", token)
            val broadcastNotice = fetchDoc("${baseUrl()}/community_config/broadcast_notice", token)
            val overrides = fetchCollection("${baseUrl()}/question_overrides", token, 2000)
            cacheOverridesLocally(context, overrides)
            val questionBankDocs = runCatching {
                fetchCollection("${baseUrl()}/question_bank", token, 2000)
            }.getOrDefault(emptyList())
            val uninstallRequests = runCatching {
                fetchCollection("${baseUrl()}/uninstall_requests", token, 50)
            }.getOrDefault(emptyList())
            val customRoles = runCatching {
                fetchCollection("${baseUrl()}/custom_roles", token, 50)
            }.getOrDefault(emptyList())
            val authSettings = runCatching {
                fetchDoc("${baseUrl()}/app_config/auth_settings", token)
            }.getOrNull()
            if (authSettings != null && authSettings.length() > 0) {
                cacheAuthSettingsLocally(context, authSettings)
            }
            val viewAsPolicy = runCatching {
                fetchDoc("${baseUrl()}/app_config/view_as_policy", token)
            }.getOrNull()
            val featureControls = runCatching {
                fetchDoc("${baseUrl()}/app_config/feature_controls", token)
            }.getOrNull()
            if (featureControls != null && featureControls.length() > 0) {
                AppPreferences.setFeatureControlsJson(context, featureControls.toString())
            }
            val updateRouter = runCatching {
                fetchDoc("${baseUrl()}/app_config/update_router", token)
            }.getOrNull()
            if (updateRouter != null && updateRouter.length() > 0) {
                AppPreferences.setUpdateRouterJson(context, updateRouter.toString())
            }
            val auditLogs = runCatching {
                fetchCollection("${baseUrl()}/admin_audit", token, 50)
                    .sortedByDescending { it.optString("timestampIso", "") }
                    .take(50)
            }.getOrDefault(emptyList())
            val deletionRequests = runCatching {
                fetchCollection("${baseUrl()}/data_deletion_requests", token, 50)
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
                put("fetchedAt", System.currentTimeMillis())
            }.toString()
            Result.success(out)
        } catch (ex: Exception) {
            Log.e(TAG, "fetchDashboardData failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun inspectStudentVault(context: Context, targetUid: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = requireAdminToken(context)
            val cleanUid = targetUid.trim()
            if (!SAFE_UID_REGEX.matches(cleanUid)) {
                throw IllegalArgumentException("Invalid student UID")
            }

            val rawProfile = fetchDoc("${baseUrl()}/users/$cleanUid", token) ?: JSONObject()
            val privacyDoc = runCatching {
                fetchDoc("${baseUrl()}/users/$cleanUid/vault_state/privacy", token)
            }.getOrNull()
            val consentGranted = rawProfile.optBoolean("diagnosticConsent", false) ||
                (privacyDoc?.optBoolean("diagnosticConsent", false) == true)
            val anonTag = anonymizedStudentTag(cleanUid)
            val cleanProfile = redactUserRecordSecrets(rawProfile)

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
                    fetchDoc("${baseUrl()}/users/$cleanUid/vault_state/summary", token)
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

            val summary = fetchDoc("${baseUrl()}/users/$cleanUid/vault_state/summary", token) ?: JSONObject()
            val tests = fetchCollection("${baseUrl()}/users/$cleanUid/test_history", token, 20)
            val chapters = fetchCollection("${baseUrl()}/users/$cleanUid/chapter_progress", token, 100)
            val bookmarks = fetchCollection("${baseUrl()}/users/$cleanUid/bookmarks", token, 40)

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
            val (adminUid, token) = requireAdminToken(context)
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

            val existingUser = runCatching { fetchDoc("${baseUrl()}/users/$cleanUid", token) }.getOrNull()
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
            commitDoc("users/$cleanUid", token, fields, listOf("role", "topperStats", "updatedAt"))

            // Mirror role change to zero-PII district_roster & topper_showcase (matches web adminInspectorService)
            runCatching {
                commitDoc(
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
                    commitDoc(
                        "topper_showcase/$cleanUid",
                        token,
                        showcaseFields,
                        listOf("uid", "name", "district", "state", "avgScore", "streakDays", "badgeUnlocked", "role", "updatedAt"),
                    )
                }
            } else if (beforeRole == "topper") {
                runCatching {
                    commitDoc(
                        "topper_showcase/$cleanUid",
                        token,
                        JSONObject().put("badgeUnlocked", false).put("role", cleanRole),
                        listOf("badgeUnlocked", "role", "updatedAt"),
                    )
                }
            }

            writeAdminAuditEntry(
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
            val (adminUid, token) = requireAdminToken(context)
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
                val bodyFields = encodeFields(fields)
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
            writeAdminAuditEntry(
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
            val (adminUid, token) = requireAdminToken(context)
            val cleanId = reportId.trim()
            val cleanStatus = if (status == "resolved") "resolved" else "open"
            if (cleanId.isBlank()) throw IllegalArgumentException("Invalid report ID")

            val fields = JSONObject().put("status", cleanStatus)
            commitDoc("crash_reports/$cleanId", token, fields, listOf("status", "updatedAt"))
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
            val (adminUid, token) = requireAdminToken(context)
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
            commitDoc(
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
            val (adminUid, token) = requireAdminToken(context)
            val fields = JSONObject().put("is_active", false)
            commitDoc(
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
            val (adminUid, token) = requireAdminToken(context)
            val cleanTitle = title.trim().take(140)
            val cleanMsg = message.trim().take(500)
            val id = "bc_${System.currentTimeMillis()}"
            val fields = JSONObject()
                .put("id", id)
                .put("title", cleanTitle)
                .put("message", cleanMsg)
                .put("is_active", active)
            commitDoc(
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
            val (adminUid, token) = requireAdminToken(context)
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
            commitDoc(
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

    suspend fun listCollection(
        context: Context,
        collectionName: String,
        limit: Int = 50
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = requireAdminToken(context)
            val cleanName = collectionName.trim()
            if (!SAFE_COLLECTION_REGEX.matches(cleanName)) {
                throw IllegalArgumentException("Invalid collection name: $cleanName")
            }
            val safeLimit = limit.coerceIn(1, 200)
            val docs = fetchCollection("${baseUrl()}/$cleanName", token, safeLimit)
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
            val (adminUid, token) = requireAdminToken(context)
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
            patchDoc("${baseUrl()}/$cleanPath", token, data)
            when (cleanPath) {
                "app_config/update_router" -> AppPreferences.setUpdateRouterJson(context, data.toString())
                "app_config/auth_settings" -> cacheAuthSettingsLocally(context, data)
                "app_config/feature_controls" -> {
                    AppPreferences.setFeatureControlsJson(context, data.toString())
                    val gArr = data.optJSONArray("allowedThemes")
                    val afterThemes = if (gArr == null || gArr.length() == 0) "all" else (0 until gArr.length()).joinToString(",") { gArr.optString(it) }
                    writeAdminAuditEntry(context, token, adminUid, "theme_allowlist", "app_config/feature_controls", "update", "global=$afterThemes")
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
            val (adminUid, token) = requireAdminToken(context)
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
            patchDoc("${baseUrl()}/uninstall_requests/$cleanUid", token, fields)
            patchDoc("${baseUrl()}/users/$cleanUid/security_control/uninstall_lock", token, fields)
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
            val (adminUid, token) = requireAdminToken(context)
            val roles = fetchCollection("${baseUrl()}/custom_roles", token, 50)
            val viewAsPolicy = fetchDoc("${baseUrl()}/app_config/view_as_policy", token)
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
            patchDoc("${baseUrl()}/uninstall_requests/$uid", token, fields)
            patchDoc("${baseUrl()}/users/$uid/security_control/uninstall_lock", token, fields)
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
            val doc = fetchDoc("${baseUrl()}/users/$uid/security_control/uninstall_lock", token)
                ?: fetchDoc("${baseUrl()}/uninstall_requests/$uid", token)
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
            val doc = fetchDoc("${baseUrl()}/app_config/$cleanDocId", token)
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

    private fun fetchDoc(urlStr: String, idToken: String?): JSONObject? {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            if (!idToken.isNullOrBlank()) {
                setRequestProperty("Authorization", "Bearer $idToken")
            }
            connectTimeout = 10000
            readTimeout = 10000
        }
        return try {
            val code = conn.responseCode
            if (code == 404) return null
            if (code !in 200..299) return null
            val text = conn.inputStream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }.orEmpty()
            val doc = JSONObject(text)
            decodeFields(doc.optJSONObject("fields") ?: JSONObject())
        } finally {
            conn.disconnect()
        }
    }

    private fun fetchCollection(urlStr: String, idToken: String, pageSize: Int): List<JSONObject> {
        val out = ArrayList<JSONObject>()
        var pageToken = ""
        for (page in 0 until 10) {
            val pageQuery = if (pageToken.isBlank()) {
                "$urlStr?pageSize=$pageSize"
            } else {
                "$urlStr?pageSize=$pageSize&pageToken=${URLEncoder.encode(pageToken, "UTF-8")}"
            }
            val conn = (URL(pageQuery).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $idToken")
                connectTimeout = 10000
                readTimeout = 10000
            }
            val responseJson = try {
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = conn.errorStream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }.orEmpty()
                    Log.w(TAG, "fetchCollection $urlStr failed ($code): ${err.take(200)}")
                    break
                }
                val text = conn.inputStream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }.orEmpty()
                JSONObject(text)
            } finally {
                conn.disconnect()
            }
            val docs = responseJson.optJSONArray("documents")
            if (docs != null) {
                for (i in 0 until docs.length()) {
                    val doc = docs.optJSONObject(i) ?: continue
                    val obj = decodeFields(doc.optJSONObject("fields") ?: JSONObject())
                    val name = doc.optString("name")
                    if (name.contains("/")) {
                        obj.put("_docId", name.substringAfterLast("/"))
                    }
                    out.add(obj)
                }
            }
            pageToken = responseJson.optString("nextPageToken", "").trim()
            if (pageToken.isBlank()) break
        }
        return out
    }

    private fun commitDoc(
        relDocPath: String,
        idToken: String,
        data: JSONObject,
        maskFields: List<String>
    ) {
        val projectId = BuildConfig.FIREBASE_PROJECT_ID.trim()
        val docName = "projects/$projectId/databases/(default)/documents/$relDocPath"
        val fields = encodeFields(data)
        val updateWrite = JSONObject()
            .put("update", JSONObject().put("name", docName).put("fields", fields))
            .put("updateMask", JSONObject().put("fieldPaths", JSONArray(maskFields)))
            .put(
                "updateTransforms",
                JSONArray().put(
                    JSONObject()
                        .put("fieldPath", "updatedAt")
                        .put("setToServerValue", "REQUEST_TIME")
                )
            )
        val body = JSONObject().put("writes", JSONArray().put(updateWrite)).toString()
        val commitUrl = "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents:commit"
        val conn = (URL(commitUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            setRequestProperty("Authorization", "Bearer $idToken")
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            connectTimeout = 10000
            readTimeout = 10000
            doOutput = true
        }
        try {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body) }
            val code = conn.responseCode
            if (code !in 200..299) {
                val err = conn.errorStream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }.orEmpty()
                throw IllegalStateException("Firestore commit failed ($code): $err")
            }
        } finally {
            conn.disconnect()
        }
    }

    private fun writeAdminAuditEntry(
        context: Context,
        token: String,
        adminUid: String,
        action: String,
        target: String,
        before: String,
        after: String,
    ) {
        runCatching {
            val email = GoogleSignInManager.currentUser(context)?.email.orEmpty().trim().take(120)
            val nowIso = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US).apply {
                timeZone = java.util.TimeZone.getTimeZone("UTC")
            }.format(java.util.Date())
            val data = JSONObject()
                .put("actorUid", adminUid)
                .put("actorEmail", email)
                .put("action", action.take(80))
                .put("target", target.take(160))
                .put("before", before.take(160))
                .put("after", after.take(160))
                .put("timestampIso", nowIso)
            val body = JSONObject().put("fields", encodeFields(data).put("timestamp", JSONObject().put("timestampValue", nowIso))).toString()
            val conn = (URL("${baseUrl()}/admin_audit").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 8000
                readTimeout = 8000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body) }
                conn.responseCode
            } finally {
                conn.disconnect()
            }
        }
    }

    private fun patchDoc(urlStr: String, idToken: String, data: JSONObject) {
        val fields = encodeFields(data)
        val maskParams = mutableListOf<String>()
        val keys = data.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            if (data.opt(k) == null) continue
            val fieldPath = if (Regex("^[a-zA-Z_][a-zA-Z0-9_]*$").matches(k)) {
                k
            } else {
                "`${k.replace("`", "")}`"
            }
            maskParams.add("updateMask.fieldPaths=${URLEncoder.encode(fieldPath, "UTF-8")}")
        }
        val finalUrl = if (maskParams.isEmpty()) {
            urlStr
        } else {
            val sep = if (urlStr.contains("?")) "&" else "?"
            urlStr + sep + maskParams.joinToString("&")
        }
        val body = JSONObject().put("fields", fields).toString()
        val conn = (URL(finalUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "PATCH"
            setRequestProperty("Authorization", "Bearer $idToken")
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            connectTimeout = 10000
            readTimeout = 10000
            doOutput = true
        }
        try {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body) }
            val code = conn.responseCode
            if (code !in 200..299) {
                val err = conn.errorStream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }.orEmpty()
                throw IllegalStateException("Firestore update failed ($code): $err")
            }
        } finally {
            conn.disconnect()
        }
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

    private fun deleteDocByPath(docPath: String, token: String) {
        val url = URL("${baseUrl()}/${docPath.trimStart('/')}")
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "DELETE"
            connectTimeout = 8_000
            readTimeout = 8_000
            setRequestProperty("Authorization", "Bearer $token")
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299 && code != 404) {
                val err = conn.errorStream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }.orEmpty()
                throw IllegalStateException("Firestore delete failed ($code): $err")
            }
        } finally {
            conn.disconnect()
        }
    }

    private fun queryPublicNotesByAuthor(uid: String, token: String): List<String> {
        val url = URL("${baseUrl()}:runQuery")
        val structured = JSONObject().put(
            "structuredQuery",
            JSONObject()
                .put("from", JSONArray().put(JSONObject().put("collectionId", "public_notes")))
                .put(
                    "where",
                    JSONObject().put(
                        "fieldFilter",
                        JSONObject()
                            .put("field", JSONObject().put("fieldPath", "authorUid"))
                            .put("op", "EQUAL")
                            .put("value", JSONObject().put("stringValue", uid))
                    )
                )
        )
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            doOutput = true
            connectTimeout = 8_000
            readTimeout = 8_000
            setRequestProperty("Authorization", "Bearer $token")
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
        }
        try {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(structured.toString()) }
            val code = conn.responseCode
            if (code !in 200..299) return emptyList()
            val text = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
            val arr = JSONArray(text)
            val ids = mutableListOf<String>()
            for (i in 0 until arr.length()) {
                val name = arr.optJSONObject(i)?.optJSONObject("document")?.optString("name", "") ?: ""
                if (name.contains("/public_notes/")) {
                    ids.add(name.substringAfterLast("/public_notes/"))
                }
            }
            return ids
        } finally {
            conn.disconnect()
        }
    }

    private fun nowIso8601Utc(): String {
        val fmt = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        fmt.timeZone = java.util.TimeZone.getTimeZone("UTC")
        return fmt.format(java.util.Date())
    }

    suspend fun requestOwnDataDeletion(context: Context, reason: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val user = GoogleSignInManager.currentUser(context)
                ?: throw SecurityException("Sign-in required before requesting deletion.")
            val token = GoogleSignInManager.ensureFreshIdToken(context)
                ?: throw SecurityException("Auth token unavailable — please re-sign in.")
            val nowIso = nowIso8601Utc()
            val fields = JSONObject()
                .put("uid", JSONObject().put("stringValue", user.uid))
                .put("email", JSONObject().put("stringValue", user.email.take(140)))
                .put("name", JSONObject().put("stringValue", user.displayName.take(64)))
                .put("reason", JSONObject().put("stringValue", reason.ifBlank { "User requested in-app account & cloud data deletion" }.take(300)))
                .put("status", JSONObject().put("stringValue", "requested"))
                .put("requestedAt", JSONObject().put("timestampValue", nowIso))
                .put("updatedAt", JSONObject().put("timestampValue", nowIso))
            val docPath = "projects/${BuildConfig.FIREBASE_PROJECT_ID}/databases/(default)/documents/data_deletion_requests/${user.uid}"
            val commitBody = JSONObject().put(
                "writes",
                JSONArray().put(
                    JSONObject()
                        .put("update", JSONObject().put("name", docPath).put("fields", fields))
                )
            )
            val url = URL("${baseUrl()}:commit")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                doOutput = true
                connectTimeout = 8_000
                readTimeout = 8_000
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(commitBody.toString()) }
                val code = conn.responseCode
                if (code !in 200..299) {
                    val err = conn.errorStream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }.orEmpty()
                    throw IllegalStateException("Deletion request failed ($code): $err")
                }
            } finally {
                conn.disconnect()
            }
            Result.success(JSONObject().put("ok", true).put("status", "requested").toString())
        } catch (ex: Exception) {
            Result.failure(ex)
        }
    }

    suspend fun processDeletionRequest(context: Context, targetUid: String): Result<Int> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = requireAdminToken(context)
            val uid = targetUid.trim()
            if (uid.isEmpty()) throw IllegalArgumentException("Target UID is required.")
            val nowProcessing = nowIso8601Utc()
            patchDoc(
                "${baseUrl()}/data_deletion_requests/$uid",
                token,
                JSONObject()
                    .put("status", "processing")
                    .put("processedBy", adminUid)
                    .put("processedAt", nowProcessing)
                    .put("updatedAt", nowProcessing)
            )
            var deleted = 0
            val subcols = listOf(
                "vault_state", "test_history", "chapter_progress",
                "bookmarks", "focus_logs", "feature_grants", "security_control"
            )
            for (sub in subcols) {
                val docs = fetchCollection("${baseUrl()}/users/$uid/$sub", token, 200)
                for (d in docs) {
                    val docId = d.optString("_docId", "")
                    if (docId.isNotEmpty()) {
                        deleteDocByPath("users/$uid/$sub/$docId", token)
                        deleted += 1
                    }
                }
            }
            deleteDocByPath("district_roster/$uid", token); deleted += 1
            deleteDocByPath("topper_showcase/$uid", token); deleted += 1
            for (noteId in queryPublicNotesByAuthor(uid, token)) {
                deleteDocByPath("public_notes/$noteId", token)
                deleted += 1
            }
            deleteDocByPath("uninstall_requests/$uid", token); deleted += 1
            deleteDocByPath("users/$uid", token); deleted += 1

            val auditId = "del_${System.currentTimeMillis()}_${uid.take(8)}"
            val nowDone = nowIso8601Utc()
            runCatching {
                patchDoc(
                    "${baseUrl()}/admin_audit/$auditId",
                    token,
                    JSONObject()
                        .put("actorUid", adminUid)
                        .put("action", "data_deletion_process")
                        .put("target", "users/$uid")
                        .put("before", "requested/processing")
                        .put("after", "completed ($deleted docs)")
                        .put("timestampIso", nowDone)
                )
            }
            patchDoc(
                "${baseUrl()}/data_deletion_requests/$uid",
                token,
                JSONObject()
                    .put("status", "completed")
                    .put("processedBy", adminUid)
                    .put("processedAt", nowDone)
                    .put("updatedAt", nowDone)
                    .put("note", "Deleted $deleted cloud records.")
            )
            Result.success(deleted)
        } catch (ex: Exception) {
            Log.e(TAG, "processDeletionRequest failed", ex)
            Result.failure(ex)
        }
    }

    suspend fun rejectDeletionRequest(context: Context, targetUid: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val (adminUid, token) = requireAdminToken(context)
            val uid = targetUid.trim()
            if (uid.isEmpty()) throw IllegalArgumentException("Target UID is required.")
            val nowIso = nowIso8601Utc()
            patchDoc(
                "${baseUrl()}/data_deletion_requests/$uid",
                token,
                JSONObject()
                    .put("status", "rejected")
                    .put("processedBy", adminUid)
                    .put("processedAt", nowIso)
                    .put("updatedAt", nowIso)
                    .put("note", "Rejected by admin")
            )
            Result.success(Unit)
        } catch (ex: Exception) {
            Log.e(TAG, "rejectDeletionRequest failed", ex)
            Result.failure(ex)
        }
    }

    private fun encodeFields(data: JSONObject): JSONObject {
        val fields = JSONObject()
        val keys = data.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            val v = data.opt(k) ?: continue
            fields.put(k, encodeValue(v))
        }
        return fields
    }

    private fun encodeValue(v: Any?): JSONObject {
        return when (v) {
            null, JSONObject.NULL -> JSONObject().put("nullValue", JSONObject.NULL)
            is Boolean -> JSONObject().put("booleanValue", v)
            is Int, is Long -> JSONObject().put("integerValue", v.toString())
            is Double, is Float -> {
                val d = v.toString().toDoubleOrNull()?.takeIf { it.isFinite() } ?: 0.0
                JSONObject().put("doubleValue", d)
            }
            is JSONObject -> JSONObject().put("mapValue", JSONObject().put("fields", encodeFields(v)))
            is JSONArray -> {
                val arr = JSONArray()
                for (i in 0 until v.length()) {
                    arr.put(encodeValue(v.opt(i)))
                }
                JSONObject().put("arrayValue", JSONObject().put("values", arr))
            }
            else -> JSONObject().put("stringValue", v.toString())
        }
    }

    private fun decodeFields(fields: JSONObject): JSONObject {
        val out = JSONObject()
        val keys = fields.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            val vObj = fields.optJSONObject(k) ?: continue
            val decoded = decodeValue(vObj)
            if (decoded != null) {
                out.put(k, decoded)
            }
        }
        return out
    }

    private fun decodeValue(vObj: JSONObject): Any? {
        return when {
            vObj.has("stringValue") -> vObj.optString("stringValue")
            vObj.has("integerValue") -> vObj.optString("integerValue").toLongOrNull() ?: 0L
            vObj.has("doubleValue") -> vObj.optDouble("doubleValue", 0.0)
            vObj.has("booleanValue") -> vObj.optBoolean("booleanValue", false)
            vObj.has("timestampValue") -> vObj.optString("timestampValue")
            vObj.has("nullValue") -> JSONObject.NULL
            vObj.has("mapValue") -> {
                val mapFields = vObj.optJSONObject("mapValue")?.optJSONObject("fields") ?: JSONObject()
                decodeFields(mapFields)
            }
            vObj.has("arrayValue") -> {
                val values = vObj.optJSONObject("arrayValue")?.optJSONArray("values")
                val arr = JSONArray()
                if (values != null) {
                    for (i in 0 until values.length()) {
                        val itemObj = values.optJSONObject(i) ?: continue
                        val decodedItem = decodeValue(itemObj)
                        if (decodedItem != null) {
                            arr.put(decodedItem)
                        }
                    }
                }
                arr
            }
            else -> null
        }
    }
}
