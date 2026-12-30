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
 * Backup export/import, PHP POST helper, visual builder layouts/templates, theme tokens/CSS, system health, job status, and DB backup operations for [AdminPanelManager].
 */
/**
 * Export a full server backup (database, settings, notes/content, media metadata, layout, theme)
 * from the PHP admin tools endpoint. Returns the backup JSON text.
 */
suspend fun AdminPanelManager.exportBackup(context: Context): Result<String> = withContext(Dispatchers.IO) {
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
suspend fun AdminPanelManager.importBackup(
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
suspend fun AdminPanelManager.phpPostJson(context: Context, path: String, body: JSONObject): Result<String> = withContext(Dispatchers.IO) {
    try {
        val text = phpAdminRequest(
            context = context,
            method = "POST",
            path = path,
            body = body.toString(),
        ) { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
    } catch (ex: Exception) {
        Log.e(TAG, "phpPostJson $path failed", ex)
        Result.failure(ex)
    }
}

suspend fun AdminPanelManager.saveBuilderLayout(context: Context, payloadJson: String): Result<String> = withContext(Dispatchers.IO) {
    try {
        val text = phpAdminRequest(
            context = context,
            method = "POST",
            path = "/api/v1/builder",
            body = payloadJson,
        ) { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
    } catch (ex: Exception) {
        Log.e(TAG, "saveBuilderLayout failed", ex)
        Result.failure(ex)
    }
}

// Sub-phase 5.6 — Consistent rendering (server layout fetch)

suspend fun AdminPanelManager.getBuilderLayout(context: Context): Result<String> = withContext(Dispatchers.IO) {
    try {
        val text = phpAdminRequest(context, "GET", "/api/v1/builder") { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
    } catch (ex: Exception) {
        Log.e(TAG, "getBuilderLayout failed", ex)
        Result.failure(ex)
    }
}

// Sub-phase 5.5 — Templates

suspend fun AdminPanelManager.getBuilderTemplates(context: Context): Result<String> = withContext(Dispatchers.IO) {
    try {
        val text = phpAdminRequest(context, "GET", "/api/v1/builder/templates") { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
    } catch (ex: Exception) {
        Log.e(TAG, "getBuilderTemplates failed", ex)
        Result.failure(ex)
    }
}

suspend fun AdminPanelManager.saveBuilderTemplate(context: Context, name: String, category: String, layoutJson: String, description: String = ""): Result<String> = withContext(Dispatchers.IO) {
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

suspend fun AdminPanelManager.deleteBuilderTemplate(context: Context, templateId: String): Result<String> = withContext(Dispatchers.IO) {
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

suspend fun AdminPanelManager.fetchThemeTokens(context: Context): Result<AdminPanelManager.ThemeTokens> = withContext(Dispatchers.IO) {
    try {
        val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
        val raw = phpV1Request(token, "/api/v1/theme/tokens")
        val json = JSONObject(raw)
        val list = mutableListOf<AdminPanelManager.ThemeTokenEntry>()
        val arr = json.optJSONArray("tokens")
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(AdminPanelManager.ThemeTokenEntry(o.optString("group"), o.optString("key"), o.optString("value")))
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
                        list.add(AdminPanelManager.ThemeTokenEntry(g, k, obj.optString(k)))
                    }
                }
            }
        }
        Result.success(AdminPanelManager.ThemeTokens(list))
    } catch (ex: Exception) {
        Log.e(TAG, "fetchThemeTokens failed", ex)
        Result.failure(ex)
    }
}

suspend fun AdminPanelManager.fetchThemeTokensDraft(context: Context): Result<String> = withContext(Dispatchers.IO) {
    try {
        val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
        Result.success(phpV1Request(token, "/api/v1/theme/tokens/draft"))
    } catch (ex: Exception) {
        Log.e(TAG, "fetchThemeTokensDraft failed", ex)
        Result.failure(ex)
    }
}

/** Phase 10.1: GET /api/v1/health — system health/readiness status. */
suspend fun AdminPanelManager.fetchSystemHealth(context: Context): Result<AdminPanelManager.HealthResponse> = withContext(Dispatchers.IO) {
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
        val checks = mutableListOf<AdminPanelManager.HealthCheck>()
        val arr = json.optJSONArray("checks")
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                checks.add(AdminPanelManager.HealthCheck(
                    name = o.optString("name", ""),
                    status = o.optString("status", "down"),
                    latencyMs = o.optInt("latencyMs", -1),
                    detail = o.optString("detail").takeIf { it.isNotBlank() }
                ))
            }
        } else if (json.has("service") || json.has("php")) {
            val svc = json.optString("service", "abhyasos-php")
            val phpVer = json.optString("php", "")
            checks.add(AdminPanelManager.HealthCheck(
                name = svc,
                status = if (ok) "ok" else "down",
                latencyMs = -1,
                detail = if (phpVer.isNotBlank()) "PHP $phpVer" else null
            ))
        }
        Result.success(AdminPanelManager.HealthResponse(ok, checkedAt, requestId, checks))
    } catch (ex: Exception) {
        Log.e(TAG, "fetchSystemHealth failed", ex)
        Result.failure(ex)
    }
}

/** Phase 10.3: GET /api/v1/jobs — job visibility with alerts. */
suspend fun AdminPanelManager.fetchJobStatus(context: Context): Result<AdminPanelManager.JobStatusResponse> = withContext(Dispatchers.IO) {
    try {
        val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
        val raw = phpV1Request(token, "/api/v1/jobs")
        val json = org.json.JSONObject(raw)
        val ok = json.optBoolean("ok", false)
        val jobs = mutableListOf<AdminPanelManager.JobStatus>()
        val arr = json.optJSONArray("jobs")
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                jobs.add(AdminPanelManager.JobStatus(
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
        Result.success(AdminPanelManager.JobStatusResponse(ok, jobs))
    } catch (ex: Exception) {
        Log.e(TAG, "fetchJobStatus failed", ex)
        Result.failure(ex)
    }
}

/** Phase 10.4: GET /api/v1/backup/status — last backup status (admin only). */
suspend fun AdminPanelManager.fetchBackupStatus(context: Context): Result<AdminPanelManager.BackupStatusResponse> = withContext(Dispatchers.IO) {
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
        Result.success(AdminPanelManager.BackupStatusResponse(ok, status, path, sizeBytes, lastTime, encrypted, integrityCheck, recoveryTimeMs, outcome))
    } catch (ex: Exception) {
        Log.e(TAG, "fetchBackupStatus failed", ex)
        Result.failure(ex)
    }
}

/** Phase 10.4: POST /api/v1/backup/trigger — trigger an on-demand DB backup (admin only). */
suspend fun AdminPanelManager.triggerBackup(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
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
suspend fun AdminPanelManager.publishThemeTokens(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
    try {
        val (_, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
        phpV1Request(token, "/api/v1/theme/tokens/publish", "POST", "{}")
        Result.success(Unit)
    } catch (ex: Exception) {
        Log.e(TAG, "publishThemeTokens failed", ex)
        Result.failure(ex)
    }
}

suspend fun AdminPanelManager.resetThemeTokensDraft(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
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
suspend fun AdminPanelManager.fetchThemeCss(context: Context): Result<String> = withContext(Dispatchers.IO) {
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
