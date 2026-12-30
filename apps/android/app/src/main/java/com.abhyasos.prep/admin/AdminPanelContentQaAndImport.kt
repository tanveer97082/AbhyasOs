package com.abhyasos.prep

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Locale

/**
 * Content quality checks, bilingual completeness reporting, CSV/JSON import/rollback/provenance, and MCQ QA operations for [AdminPanelManager].
 */
/**
 * Run automated content-quality checks over all chapter JSONs on the PHP
 * backend (GET /api/admin/content/checks). Returns the raw JSON report
 * string, or a failure on error/unauthorized.
 */
suspend fun AdminPanelManager.fetchContentChecks(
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
        val text = phpAdminRequest(
            context = context,
            method = "GET",
            path = "/api/admin/content/checks?$query",
            connectTimeout = 60000,
            readTimeout = 120000,
        ) { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
    } catch (ex: Exception) {
        Log.e(TAG, "fetchContentChecks failed", ex)
        Result.failure(ex)
    }
}

/**
 * Fetch bilingual completeness / missing-field report (GET /api/admin/content/bilingual-report).
 * Query params: subject, class, status, missing, page, limit. Returns the raw JSON report string.
 */
suspend fun AdminPanelManager.fetchContentBilingualReport(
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
        val text = phpAdminRequest(
            context = context,
            method = "GET",
            path = "/api/admin/content/bilingual-report?$query",
            connectTimeout = 60000,
            readTimeout = 120000,
        ) { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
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
suspend fun AdminPanelManager.contentImportDryRun(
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
        val text = phpAdminRequest(
            context = context,
            method = "POST",
            path = "/api/admin/content/import-dry-run",
            connectTimeout = 30000,
            readTimeout = 120000,
            body = body.toString(),
        ) { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
    } catch (ex: Exception) {
        Log.e(TAG, "contentImportDryRun failed", ex)
        Result.failure(ex)
    }
}

/**
 * Execute a CSV/JSON import (POST /api/admin/content/import).
 * Same body as dry-run but without dryRun. Writes data and records a rollback snapshot.
 */
suspend fun AdminPanelManager.contentImport(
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
        val text = phpAdminRequest(
            context = context,
            method = "POST",
            path = "/api/admin/content/import",
            connectTimeout = 30000,
            readTimeout = 120000,
            body = body.toString(),
        ) { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
    } catch (ex: Exception) {
        Log.e(TAG, "contentImport failed", ex)
        Result.failure(ex)
    }
}

/**
 * Rollback an import to its recorded revision snapshot (POST /api/admin/content/import-rollback).
 * Body: { snapshotId?: string, target?: 'chapters'|'mcqs'|'notices' }
 */
suspend fun AdminPanelManager.contentImportRollback(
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
        val text = phpAdminRequest(
            context = context,
            method = "POST",
            path = "/api/admin/content/import-rollback",
            connectTimeout = 30000,
            readTimeout = 120000,
            body = body.toString(),
        ) { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
    } catch (ex: Exception) {
        Log.e(TAG, "contentImportRollback failed", ex)
        Result.failure(ex)
    }
}

/**
 * Fetch import provenance / history (GET /api/admin/content/provenance).
 * Query: ?target=chapters|mcqs|notices
 */
suspend fun AdminPanelManager.contentProvenance(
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
        val text = phpAdminRequest(
            context = context,
            method = "GET",
            path = "/api/admin/content/provenance?$query",
            connectTimeout = 30000,
            readTimeout = 60000,
        ) { conn ->
            readBody(conn.inputStream)
        }
        Result.success(text)
    } catch (ex: Exception) {
        Log.e(TAG, "contentProvenance failed", ex)
        Result.failure(ex)
    }
}

/**
 * Fetch MCQ QA report (GET /api/admin/content/mcqs/qa-report).
 * Query params: subject, class, tier, difficulty, qaIssue, page, limit.
 * Gated by mcqs.qa_report capability on the PHP side.
 */
suspend fun AdminPanelManager.fetchMcqQaReport(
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
suspend fun AdminPanelManager.mcqQaAction(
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
