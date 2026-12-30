package com.abhyasos.prep

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

/**
 * Phase 9.1 staff account protection, idle timeout/re-auth tracking, and Phase 9.2 access review operations for [AdminPanelManager].
 */
// ==================== Phase 9.1 — Staff account protection (PHP panel) ====================

/** List the logged-in staff user's active sessions/devices (GET /api/admin/staff/sessions). */
suspend fun AdminPanelManager.fetchStaffSessions(context: Context): Result<List<AdminPanelManager.StaffSession>> = withContext(Dispatchers.IO) {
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
            val list = mutableListOf<AdminPanelManager.StaffSession>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(AdminPanelManager.StaffSession(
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
suspend fun AdminPanelManager.revokeStaffSession(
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
suspend fun AdminPanelManager.fetchStaffMfa(context: Context): Result<Boolean> = withContext(Dispatchers.IO) {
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
suspend fun AdminPanelManager.toggleStaffMfa(context: Context, enable: Boolean): Result<Unit> = withContext(Dispatchers.IO) {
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
suspend fun AdminPanelManager.fetchStaffLoginAlerts(context: Context): Result<List<AdminPanelManager.LoginAlert>> = withContext(Dispatchers.IO) {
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
            val list = mutableListOf<AdminPanelManager.LoginAlert>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    list.add(AdminPanelManager.LoginAlert(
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
suspend fun AdminPanelManager.ackStaffLoginAlert(context: Context, alertId: Int): Result<Unit> = withContext(Dispatchers.IO) {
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
suspend fun AdminPanelManager.fetchStaffIdleTimeout(context: Context): Result<Int> = withContext(Dispatchers.IO) {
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
suspend fun AdminPanelManager.reauthStaff(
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
suspend fun AdminPanelManager.mfaVerify(context: Context, challenge: String, totpCode: String): Result<String> = withContext(Dispatchers.IO) {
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
fun AdminPanelManager.recordAdminActivity(context: Context) {
    AppPreferences.prefs(context).edit().putLong(PREF_ADMIN_LAST_ACTIVITY, System.currentTimeMillis()).apply()
}

/** Record that the admin has just re-authenticated (resets idle + re-auth window). */
fun AdminPanelManager.markAdminReauth(context: Context) {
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
fun AdminPanelManager.isAdminIdleExceeded(context: Context): Boolean {
    val prefs = AppPreferences.prefs(context)
    val lastActivity = prefs.getLong(PREF_ADMIN_LAST_ACTIVITY, 0L)
    if (lastActivity <= 0L) return false
    val idleMinutes = getAdminIdleTimeoutMinutes(context)
    if (idleMinutes <= 0) return false // disabled
    return (System.currentTimeMillis() - lastActivity) > (idleMinutes.toLong() * 60 * 1000)
}

/** Reads admin_idle_timeout_minutes from locally cached auth_settings (default 30). */
fun AdminPanelManager.getAdminIdleTimeoutMinutes(context: Context): Int {
    val raw = AppPreferences.prefs(context).getString(PREF_AUTH_SETTINGS, "{}").orEmpty()
    return runCatching { JSONObject(raw).optInt("admin_idle_timeout_minutes", 30) }.getOrDefault(30)
}

/**
 * Returns a failed Result when idle timeout is exceeded (caller should prompt
 * for re-auth). Otherwise returns success. Call before high-impact actions.
 */
suspend fun AdminPanelManager.requireAuthIfIdle(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
    if (isAdminIdleExceeded(context)) {
        Result.failure(IllegalStateException("idle_timeout_exceeded"))
    } else {
        Result.success(Unit)
    }
}

// ==================== Phase 9.2 — Access reviews (PHP panel) ====================

/** List least-privilege role presets (GET /api/admin/access/presets). */
suspend fun AdminPanelManager.fetchAccessPresets(context: Context): Result<List<AdminPanelManager.AccessPreset>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/access/presets")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("presets")
        val list = mutableListOf<AdminPanelManager.AccessPreset>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val caps = mutableListOf<String>()
                val cArr = o.optJSONArray("capabilities")
                if (cArr != null) {
                    for (j in 0 until cArr.length()) caps.add(cArr.optString(j, ""))
                }
                list.add(AdminPanelManager.AccessPreset(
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
suspend fun AdminPanelManager.applyAccessPreset(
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
suspend fun AdminPanelManager.fetchAccessGrants(context: Context): Result<List<AdminPanelManager.AccessGrant>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/access/grants")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("grants")
        val list = mutableListOf<AdminPanelManager.AccessGrant>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val caps = mutableListOf<String>()
                val cArr = o.optJSONArray("capabilities")
                if (cArr != null) {
                    for (j in 0 until cArr.length()) caps.add(cArr.optString(j, ""))
                }
                list.add(AdminPanelManager.AccessGrant(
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
suspend fun AdminPanelManager.setGrantExpiry(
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
suspend fun AdminPanelManager.fetchAccessReviews(context: Context): Result<List<AdminPanelManager.AccessReview>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/access/reviews")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("reviews")
        val list = mutableListOf<AdminPanelManager.AccessReview>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(AdminPanelManager.AccessReview(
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
suspend fun AdminPanelManager.createAccessReview(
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
suspend fun AdminPanelManager.fetchAccessReviewDecisions(
    context: Context,
    reviewId: Int,
): Result<Pair<AdminPanelManager.AccessReview, List<AdminPanelManager.AccessReviewDecision>>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/access/reviews/$reviewId/decisions")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val reviewObj = json.optJSONObject("review")
        val review = AdminPanelManager.AccessReview(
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
        val list = mutableListOf<AdminPanelManager.AccessReviewDecision>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val caps = mutableListOf<String>()
                val cArr = o.optJSONArray("current_capabilities")
                if (cArr != null) {
                    for (j in 0 until cArr.length()) caps.add(cArr.optString(j, ""))
                }
                list.add(AdminPanelManager.AccessReviewDecision(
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
suspend fun AdminPanelManager.recordAccessReviewDecision(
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
suspend fun AdminPanelManager.completeAccessReview(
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
