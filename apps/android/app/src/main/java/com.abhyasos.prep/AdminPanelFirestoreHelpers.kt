package com.abhyasos.prep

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
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

/**
 * Low-level Firestore REST wire helpers, field codecs, audit logging, and GDPR deletion
 * execution split out of AdminPanelManager.
 */
internal object AdminPanelFirestoreHelpers {

    private const val TAG = "AdminPanel"
    private val SAFE_UID_REGEX = Regex("^[a-zA-Z0-9_-]{1,128}$")

    fun baseUrl(): String {
        val projectId = BuildConfig.FIREBASE_PROJECT_ID.trim()
        return "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents"
    }

    fun anonymizedStudentTag(uid: String): String {
        val digest = MessageDigest.getInstance("SHA-256")
            .digest(uid.toByteArray(Charsets.UTF_8))
        val hex = digest.joinToString("") { "%02X".format(it) }.take(6)
        return "STU-$hex"
    }

    fun redactUserRecordSecrets(userObj: JSONObject): JSONObject {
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

    suspend fun requireAdminToken(context: Context): Pair<String, String> {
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
        val liveUserDoc = runCatching { fetchDoc(context, "${baseUrl()}/users/$uid", token) }.getOrNull()
        val liveRole = liveUserDoc?.optString("role", "")?.trim()?.lowercase().orEmpty()
        if (liveRole.isNotBlank()) {
            GoogleSignInManager.setCachedUserRole(context, uid, liveRole)
        }
        val confirmedAdmin = (liveRole == "admin" || liveRole == "super_admin" || liveRole == "owner") ||
            (liveRole.isBlank() && isAllowlisted && GoogleSignInManager.isAdmin(context))
        if (!confirmedAdmin) {
            throw SecurityException("Admin access denied.")
        }
        return uid to token
    }

    /**
     * GET a Firestore doc with the given Bearer token (nullable: unauthenticated
     * reads are supported by passing null). On HTTP 401 (expired / revoked token
     * mid-flight) the ID token is force-refreshed once and the request is retried
     * silently, so background jobs don't surface a 401 after a fresh login.
     */
    suspend fun fetchDoc(context: Context, urlStr: String, idToken: String?): JSONObject? {
        var token = idToken
        var attempt = 0
        while (attempt < 2) {
            val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                if (!token.isNullOrBlank()) {
                    setRequestProperty("Authorization", "Bearer $token")
                }
                connectTimeout = 10000
                readTimeout = 10000
            }
            try {
                val code = conn.responseCode
                if (code == 404) return null
                if (code !in 200..299) {
                    if (code == 401 && attempt == 0 && !token.isNullOrBlank()) {
                        val fresh = GoogleSignInManager.forceRefreshIdToken(context)
                            ?: GoogleSignInManager.ensureFreshIdToken(context)
                            ?: return null
                        token = fresh
                        attempt++
                        continue
                    }
                    return null
                }
                val body = conn.inputStream?.let { stream ->
                    BufferedReader(InputStreamReader(stream)).use { it.readText() }
                }.orEmpty()
                return decodeFields(JSONObject(body).optJSONObject("fields") ?: JSONObject())
            } finally {
                conn.disconnect()
            }
        }
        return null
    }

    /**
     * GET a Firestore collection with the given Bearer token, paginating up to
     * 10 pages. On HTTP 401 the ID token is force-refreshed once and the current
     * page is retried silently.
     */
    /**
     * GET a Firestore collection with the given Bearer token, paginating up to
     * 10 pages. On HTTP 401 the ID token is force-refreshed once and the current
     * page is retried silently.
     */
    suspend fun fetchCollection(context: Context, urlStr: String, idToken: String, pageSize: Int): List<JSONObject> {
        val out = ArrayList<JSONObject>()
        var pageToken = ""
        var token = idToken
        for (page in 0 until 10) {
            val pageQuery = if (pageToken.isBlank()) {
                "$urlStr?pageSize=$pageSize"
            } else {
                "$urlStr?pageSize=$pageSize&pageToken=${URLEncoder.encode(pageToken, "UTF-8")}"
            }
            var pageSucceeded = false
            var attempt = 0
            while (attempt < 2 && !pageSucceeded) {
                val conn = (URL(pageQuery).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    setRequestProperty("Authorization", "Bearer $token")
                    connectTimeout = 10000
                    readTimeout = 10000
                }
                try {
                    val code = conn.responseCode
                    if (code !in 200..299) {
                        val err = conn.errorStream?.let { stream ->
                            BufferedReader(InputStreamReader(stream)).use { r -> r.readText() }
                        }.orEmpty()
                        if (code == 401 && attempt == 0) {
                            val fresh = GoogleSignInManager.forceRefreshIdToken(context)
                                ?: GoogleSignInManager.ensureFreshIdToken(context)
                                ?: return out
                            token = fresh
                            attempt++
                            continue
                        }
                        Log.w(TAG, "fetchCollection $urlStr failed ($code): ${err.take(200)}")
                        return out
                    }
                    val text = conn.inputStream?.let { stream ->
                        BufferedReader(InputStreamReader(stream)).use { r -> r.readText() }
                    }.orEmpty()
                    val responseJson = JSONObject(text)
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
                    pageSucceeded = true
                } finally {
                    conn.disconnect()
                }
            }
            if (!pageSucceeded) break
            if (pageToken.isBlank()) break
        }
        return out
    }

    fun commitDoc(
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

    fun writeAdminAuditEntry(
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
            val nowIso = nowIso8601Utc()
            val data = JSONObject()
                .put("actorUid", adminUid)
                .put("actorEmail", email)
                .put("action", action.take(80))
                .put("target", target.take(160))
                .put("before", before.take(160))
                .put("after", after.take(160))
                .put("timestampIso", nowIso)
                // Phase 0.5 shared audit envelope (AdminContract::auditEventSchema):
                // Firestore admin_audit stays the Android-native store, but every event
                // now carries the same fields the PHP/shared API emits, so both stores
                // describe ONE event format (typed actor, source, correlation id).
                .put("schemaVersion", "1")
                .put("source", "android")
                .put("actorType", "firebase_uid")
                .put("actorId", "firebase_uid:$adminUid")
                .put("requestId", UUID.randomUUID().toString())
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

    fun patchDoc(urlStr: String, idToken: String, data: JSONObject) {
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
        val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        fmt.timeZone = TimeZone.getTimeZone("UTC")
        return fmt.format(Date())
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
                val docs = fetchCollection(context, "${baseUrl()}/users/$uid/$sub", token, 200)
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

    fun encodeFields(data: JSONObject): JSONObject {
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

    fun decodeFields(fields: JSONObject): JSONObject {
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
