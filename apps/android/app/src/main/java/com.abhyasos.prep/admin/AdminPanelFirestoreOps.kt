package com.abhyasos.prep

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

/**
 * Firestore admin, role, feature-grant, live-test, notice, question-override, uninstall-lock, and public app_config operations for [AdminPanelManager].
 */
suspend fun AdminPanelManager.inspectStudentVault(context: Context, targetUid: String): Result<String> = withContext(Dispatchers.IO) {
    try {
        val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
        val cleanUid = targetUid.trim()
        if (!SAFE_UID_REGEX.matches(cleanUid)) {
            throw IllegalArgumentException("Invalid student UID")
        }

        val rawProfile = AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/users/$cleanUid", token) ?: JSONObject()
        val privacyDoc = runCatching {
            AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/users/$cleanUid/vault_state/privacy", token)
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
                AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/users/$cleanUid/vault_state/summary", token)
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

        val summary = AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/users/$cleanUid/vault_state/summary", token) ?: JSONObject()
        val tests = AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/users/$cleanUid/test_history", token, 20)
        val chapters = AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/users/$cleanUid/chapter_progress", token, 100)
        val bookmarks = AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/users/$cleanUid/bookmarks", token, 40)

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

suspend fun AdminPanelManager.updateUserRole(context: Context, targetUid: String, newRole: String): Result<Unit> = withContext(Dispatchers.IO) {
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
            throw IllegalStateException("You cannot remove your own admin role.")
        }

        val existingUser = runCatching { AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/users/$cleanUid", token) }.getOrNull()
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

suspend fun AdminPanelManager.setFeatureGrant(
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

suspend fun AdminPanelManager.updateCrashStatus(context: Context, reportId: String, status: String): Result<Unit> = withContext(Dispatchers.IO) {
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

suspend fun AdminPanelManager.publishLiveTest(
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

suspend fun AdminPanelManager.endLiveTest(context: Context, @Suppress("UNUSED_PARAMETER") testId: String): Result<Unit> = withContext(Dispatchers.IO) {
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

suspend fun AdminPanelManager.publishBroadcastNotice(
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

suspend fun AdminPanelManager.saveQuestionOverride(context: Context, payloadJson: String): Result<String> = withContext(Dispatchers.IO) {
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

suspend fun AdminPanelManager.listCollection(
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
        val docs = AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/$cleanName", token, safeLimit)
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

suspend fun AdminPanelManager.upsertDoc(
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

suspend fun AdminPanelManager.resolveUninstallRequest(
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

suspend fun AdminPanelManager.fetchCustomRolesAndPolicy(context: Context): Result<String> = withContext(Dispatchers.IO) {
    try {
        val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
        val roles = AdminPanelFirestoreHelpers.fetchCollection(context, "${baseUrl()}/custom_roles", token, 50)
        val viewAsPolicy = AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/app_config/view_as_policy", token)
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

suspend fun AdminPanelManager.submitOwnUninstallRequest(context: Context, reason: String): Result<String> = withContext(Dispatchers.IO) {
    try {
        val user = GoogleSignInManager.currentUser(context)
            ?: throw IllegalStateException("Please sign in first.")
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

suspend fun AdminPanelManager.fetchOwnUninstallLock(context: Context): Result<String> = withContext(Dispatchers.IO) {
    try {
        val user = GoogleSignInManager.currentUser(context)
            ?: throw IllegalStateException("Please sign in first.")
        val uid = user.uid.trim()
        if (uid.isBlank() || uid.contains("/") || uid.contains("..")) {
            throw IllegalStateException("Valid user UID missing.")
        }
        val token = GoogleSignInManager.ensureFreshIdToken(context)
            ?: throw IllegalStateException("Auth token missing — please sign in again.")
        val doc = AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/users/$uid/security_control/uninstall_lock", token)
            ?: AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/uninstall_requests/$uid", token)
            ?: JSONObject().put("uid", uid).put("status", "none")
        if (!doc.has("uid")) doc.put("uid", uid)
        if (!doc.has("status")) doc.put("status", "none")
        Result.success(doc.toString())
    } catch (ex: Exception) {
        Log.e(TAG, "fetchOwnUninstallLock failed", ex)
        Result.failure(ex)
    }
}

suspend fun AdminPanelManager.fetchAppConfigPublic(context: Context, docId: String): Result<String> = withContext(Dispatchers.IO) {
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
        val doc = AdminPanelFirestoreHelpers.fetchDoc(context, "${baseUrl()}/app_config/$cleanDocId", token)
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

private fun AdminPanelManager.cachedAppConfigFallback(context: Context, docId: String): String? {
    return when (docId) {
        "update_router" -> AppPreferences.getUpdateRouterJson(context).trim().takeIf { it.isNotBlank() }
        "auth_settings" -> getLocalAuthSettingsJson(context).trim().takeIf { it.isNotBlank() && it != "{}" }
        else -> null
    }
}

/**
 * Creates a real loginable Demo Account via Firebase Auth REST `accounts:signUp`
 * without altering the signed-in Admin's session, then provisions `users/{uid}`
 * (and best-effort mirrors to PHP `/api/admin/users`).
 */
suspend fun AdminPanelManager.createDemoAccount(
    context: Context,
    name: String,
    email: String,
    password: String,
    role: String = "student",
    classLevel: String = "12",
    board: String = "BSEB",
    medium: String = "en"
): Result<JSONObject> = withContext(Dispatchers.IO) {
    try {
        AdminPanelFirestoreHelpers.requireAdminToken(context)
        val cleanName = name.trim().ifBlank { "Demo Student" }.take(64)
        val cleanEmail = email.trim().lowercase()
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".") || cleanEmail.length > 140) {
            throw IllegalArgumentException("Valid email address required (max 140 chars).")
        }
        if (password.length < 6 || password.length > 128) {
            throw IllegalArgumentException("Password must be 6–128 characters.")
        }
        val cleanRole = role.trim().lowercase().let {
            if (it in setOf("student", "topper", "tutor", "mentor", "tester", "admin")) it else "student"
        }
        val cleanClass = classLevel.trim().removeSuffix("th").let {
            if (it in setOf("6", "7", "8", "9", "10", "11", "12")) it else "12"
        }
        val cleanBoard = board.trim().uppercase().let {
            when (it) {
                "CBSE", "NCERT" -> "CBSE"
                "ICSE" -> "ICSE"
                "STATE", "STATE BOARD" -> "State Board"
                else -> "BSEB"
            }
        }
        val cleanMedium = if (medium.trim().lowercase() == "hi") "hi" else "en"

        val apiKey = BuildConfig.FIREBASE_API_KEY.trim()
        val projectId = BuildConfig.FIREBASE_PROJECT_ID.trim()
        if (apiKey.isBlank() || projectId.isBlank()) {
            throw IllegalStateException("Firebase Auth is not configured in this build.")
        }

        val signupEndpoint = "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=$apiKey"
        val signupBody = JSONObject().apply {
            put("email", cleanEmail)
            put("password", password)
            put("displayName", cleanName)
            put("returnSecureToken", true)
        }.toString()
        val signupRes = GoogleSignInRestHelpers.postJson(signupEndpoint, signupBody)
        val newUid = signupRes.optString("localId").trim()
        val newIdToken = signupRes.optString("idToken").trim()
        if (newUid.isBlank() || newIdToken.isBlank()) {
            throw IllegalStateException("Account creation failed — missing UID/token.")
        }

        // Provision users/{uid} using the new account's token so Firestore create rules pass.
        val docName = "projects/$projectId/databases/(default)/documents/users/$newUid"
        val topperStatsFields = JSONObject().apply {
            put("avgScore", JSONObject().put("integerValue", "0"))
            put("streakDays", JSONObject().put("integerValue", "1"))
            put("badgeUnlocked", JSONObject().put("booleanValue", false))
        }
        val fields = JSONObject().apply {
            put("uid", JSONObject().put("stringValue", newUid))
            put("email", JSONObject().put("stringValue", cleanEmail))
            put("name", JSONObject().put("stringValue", cleanName))
            put("district", JSONObject().put("stringValue", "Patna"))
            put("state", JSONObject().put("stringValue", "Bihar"))
            put("role", JSONObject().put("stringValue", "student"))
            put("medium", JSONObject().put("stringValue", cleanMedium))
            put("board", JSONObject().put("stringValue", cleanBoard))
            put("class", JSONObject().put("stringValue", cleanClass))
            put("storageMode", JSONObject().put("stringValue", "local_fallback"))
            put("topperStats", JSONObject().put("mapValue", JSONObject().put("fields", topperStatsFields)))
        }
        val maskPaths = JSONArray().apply {
            listOf(
                "uid", "email", "name", "district", "state", "role",
                "medium", "board", "class", "storageMode", "topperStats"
            ).forEach { put(it) }
        }
        val transforms = JSONArray().apply {
            put(JSONObject().put("fieldPath", "createdAt").put("setToServerValue", "REQUEST_TIME"))
            put(JSONObject().put("fieldPath", "updatedAt").put("setToServerValue", "REQUEST_TIME"))
        }
        val writeObj = JSONObject()
            .put("update", JSONObject().put("name", docName).put("fields", fields))
            .put("updateMask", JSONObject().put("fieldPaths", maskPaths))
            .put("updateTransforms", transforms)
        val commitBody = JSONObject().put("writes", JSONArray().put(writeObj)).toString()
        val commitUrl = "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents:commit"
        val conn = (URL(commitUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            setRequestProperty("Authorization", "Bearer $newIdToken")
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            connectTimeout = 10000
            readTimeout = 15000
            doOutput = true
        }
        try {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(commitBody) }
            val code = conn.responseCode
            if (code !in 200..299) {
                val errBody = conn.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty().take(300)
                throw IllegalStateException("Firestore user provisioning failed ($code): $errBody")
            }
        } finally {
            conn.disconnect()
        }

        if (cleanRole != "student") {
            updateUserRole(context, newUid, cleanRole)
        }

        // Best-effort mirror to PHP admin users table when backend is reachable.
        if (password.length >= 8) {
            runCatching {
                val phpToken = AdminPanelFirestoreHelpers.requireAdminToken(context).second
                val phpBoard = when (cleanBoard) {
                    "CBSE" -> "cbse"
                    else -> "bseb"
                }
                val phpBody = JSONObject().apply {
                    put("name", cleanName)
                    put("email", cleanEmail)
                    put("password", password)
                    put("role", cleanRole)
                    put("studentClass", "class$cleanClass")
                    put("board", phpBoard)
                    put("medium", cleanMedium)
                    put("isDemo", true)
                }.toString()
                phpV1Request(phpToken, "/api/admin/users", method = "POST", jsonBody = phpBody)
            }
        }

        val out = JSONObject().apply {
            put("ok", true)
            put("uid", newUid)
            put("name", cleanName)
            put("email", cleanEmail)
            put("password", password)
            put("role", cleanRole)
            put("classLevel", cleanClass)
            put("board", cleanBoard)
            put("medium", cleanMedium)
        }
        Result.success(out)
    } catch (ex: Exception) {
        Log.e(TAG, "createDemoAccount failed", ex)
        Result.failure(ex)
    }
}
