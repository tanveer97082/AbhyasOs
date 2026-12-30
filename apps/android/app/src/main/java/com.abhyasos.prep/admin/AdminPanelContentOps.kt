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
 * Chapter notes CRUD, content status, and Phase 7.2 review workflow operations for [AdminPanelManager].
 */
suspend fun AdminPanelManager.fetchChapterNotes(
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
        var currentToken = token
        val query = "class=${URLEncoder.encode(cleanClass, "UTF-8")}" +
            "&subject=${URLEncoder.encode(cleanSubject, "UTF-8")}" +
            "&chapterId=$cleanChapterId"
        // Phase 8.2: retry transient network failures with backoff, then fall
        // back to the locally cached chapter so it opens offline.
        val text = fetchWithRetry(3, 800) {
            val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-full?$query").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $currentToken")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                val code = conn.responseCode
                if (code == 401) {
                    val fresh = GoogleSignInManager.forceRefreshIdToken(context)
                        ?: GoogleSignInManager.ensureFreshIdToken(context)
                        ?: throw IllegalStateException("Auth token missing — please sign in again.")
                    currentToken = fresh
                    throw IllegalStateException("PHP chapter-full 401, retrying with fresh token")
                }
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
suspend fun AdminPanelManager.fetchContentStatus(context: Context, classId: String, subjectId: String, chapterId: Int): Result<AdminPanelManager.ContentStatusResponse> = withContext(Dispatchers.IO) {
    val cleanClass = classId.trim().lowercase(Locale.US)
    val cleanSubject = subjectId.trim().lowercase(Locale.US)
    val cleanChapterId = chapterId.coerceIn(1, 200)
    try {
        if (!SAFE_CLASS_SUBJECT_REGEX.matches(cleanClass) || !SAFE_CLASS_SUBJECT_REGEX.matches(cleanSubject)) {
            throw IllegalArgumentException("Invalid class or subject.")
        }
        val (adminUid, token) = AdminPanelFirestoreHelpers.requireAdminToken(context)
        var currentToken = token
        val query = "class=${URLEncoder.encode(cleanClass, "UTF-8")}" +
            "&subject=${URLEncoder.encode(cleanSubject, "UTF-8")}" +
            "&chapterId=$cleanChapterId"
        val text = fetchWithRetry(3, 800) {
            val conn = (URL("$PHP_BASE_URL/api/admin/content/chapter-full?$query").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $currentToken")
                connectTimeout = 15000
                readTimeout = 15000
            }
            try {
                val code = conn.responseCode
                if (code == 401) {
                    val fresh = GoogleSignInManager.forceRefreshIdToken(context)
                        ?: GoogleSignInManager.ensureFreshIdToken(context)
                        ?: throw IllegalStateException("Auth token missing — please sign in again.")
                    currentToken = fresh
                    throw IllegalStateException("PHP chapter-full 401, retrying with fresh token")
                }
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
        Result.success(AdminPanelManager.ContentStatusResponse(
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
            Result.success(AdminPanelManager.ContentStatusResponse(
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

suspend fun AdminPanelManager.saveChapterNotes(context: Context, payloadJson: String): Result<String> = withContext(Dispatchers.IO) {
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
suspend fun AdminPanelManager.updateContentStatus(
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
suspend fun AdminPanelManager.assignReviewer(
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
suspend fun AdminPanelManager.addReviewComment(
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
suspend fun AdminPanelManager.transitionReview(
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
suspend fun AdminPanelManager.schedulePublishReview(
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
suspend fun AdminPanelManager.unpublishReview(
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
