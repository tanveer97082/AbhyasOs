package com.bseb.revisionnotes

import android.content.Context
import android.util.Log
import com.bseb.revisionnotes.BuildConfig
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

/**
 * Syncs student progress (vault_state/summary, test_history, chapter_progress, bookmarks)
 * with Firestore under users/{uid}/... using the authenticated user's ID token.
 */
object CloudVaultSyncManager {

    private const val TAG = "CloudVaultSync"
    private val SAFE_UID_REGEX = Regex("^[a-zA-Z0-9_-]{1,128}$")

    private fun baseUrl(): String {
        val projectId = BuildConfig.FIREBASE_PROJECT_ID.trim()
        return "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents"
    }

    fun getCachedSnapshotJson(context: Context): String {
        val uid = GoogleSignInManager.currentUser(context)?.uid?.trim().orEmpty()
        if (uid.isBlank()) return "{}"
        return EncryptedAuthPrefs.getCloudVaultSnapshot(context, uid)
    }

    suspend fun syncProgress(context: Context, localPayloadJson: String): Result<String> = withContext(Dispatchers.IO) {
        val user = GoogleSignInManager.currentUser(context)
            ?: return@withContext Result.failure(IllegalStateException("Not signed in"))
        val uid = user.uid.trim()
        if (!SAFE_UID_REGEX.matches(uid)) {
            return@withContext Result.failure(IllegalArgumentException("Invalid signed-in user id"))
        }
        val idToken = GoogleSignInManager.ensureFreshIdToken(context)
            ?: return@withContext Result.failure(IllegalStateException("Missing auth token"))
        val projectId = BuildConfig.FIREBASE_PROJECT_ID.trim()
        if (projectId.isBlank()) {
            return@withContext Result.failure(IllegalStateException("Firebase projectId not configured"))
        }

        try {
            val local = runCatching { JSONObject(localPayloadJson) }.getOrDefault(JSONObject())

            // 1. Pull cloud summary + users/{uid} lightweight progress doc (shared with Web)
            val userDoc = fetchDoc("${baseUrl()}/users/$uid", idToken)
            val cloudSummary = fetchDoc("${baseUrl()}/users/$uid/vault_state/summary", idToken)
            val cloudXp = maxOf(cloudSummary?.optInt("xp", 0) ?: 0, userDoc?.optInt("xp", 0) ?: 0)
            val localXp = local.optInt("xp", 0)
            val mergedXp = maxOf(cloudXp, localXp)

            val cloudStreak = maxOf(cloudSummary?.optInt("streak", 0) ?: 0, userDoc?.optInt("streak", 0) ?: 0)
            val localStreak = local.optInt("streak", 0)
            val mergedStreak = maxOf(cloudStreak, localStreak)

            // 2. Pull & merge chapter_progress (from subcollection + users/{uid}.completedChapters)
            val cloudChapters = fetchCollection("${baseUrl()}/users/$uid/chapter_progress", idToken, 150)
            val localChapters = local.optJSONObject("chapterProgress") ?: JSONObject()
            val mergedChapters = JSONObject()
            val userCompletedArr = userDoc?.optJSONArray("completedChapters")
            if (userCompletedArr != null) {
                for (i in 0 until userCompletedArr.length()) {
                    val key = userCompletedArr.optString(i).trim()
                    if (key.contains(":")) {
                        mergedChapters.put(key, JSONObject().apply {
                            put("chapterKey", key)
                            put("completed", true)
                            put("updatedAt", System.currentTimeMillis())
                        })
                    }
                }
            }
            for (c in cloudChapters) {
                val key = c.optString("chapterKey").ifBlank { c.optString("_docId") }
                if (key.isNotBlank()) mergedChapters.put(key, c)
            }
            val localKeys = localChapters.keys()
            while (localKeys.hasNext()) {
                val k = localKeys.next()
                val lObj = localChapters.optJSONObject(k) ?: continue
                val cObj = mergedChapters.optJSONObject(k)
                if (cObj == null || lObj.optBoolean("completed", false)) {
                    mergedChapters.put(k, lObj)
                }
            }

            // 3. Pull & merge test_history (subcollection + users/{uid}.recentTestScores)
            val cloudTests = fetchCollection("${baseUrl()}/users/$uid/test_history", idToken, 50)
            val localTests = local.optJSONArray("testHistory") ?: JSONArray()
            val testMap = LinkedHashMap<String, JSONObject>()
            val userRecentTests = userDoc?.optJSONArray("recentTestScores")
            if (userRecentTests != null) {
                for (i in 0 until userRecentTests.length()) {
                    val s = userRecentTests.optJSONObject(i) ?: continue
                    val id = s.optString("id").ifBlank { "cloud_${s.optString("subject")}_${s.optString("date")}" }
                    if (id.isNotBlank()) {
                        val total = maxOf(1, s.optInt("total", 1))
                        val score = s.optInt("score", 0)
                        val pct = s.optInt("pct", 0)
                        testMap[id] = JSONObject().apply {
                            put("id", id)
                            put("subjectId", s.optString("subject"))
                            put("score", score)
                            put("maxMarks", total)
                            put("percentage", pct)
                            put("accuracyPct", pct)
                            put("timestampIso", s.optString("date"))
                        }
                    }
                }
            }
            for (t in cloudTests) {
                val id = t.optString("id").ifBlank { t.optString("_docId") }
                if (id.isNotBlank()) testMap[id] = t
            }
            for (i in 0 until localTests.length()) {
                val t = localTests.optJSONObject(i) ?: continue
                val id = t.optString("id").ifBlank { "t_${t.optString("timestampIso", i.toString())}" }
                testMap[id] = t
            }
            val mergedTests = JSONArray()
            testMap.values.take(50).forEach { mergedTests.put(it) }

            // 4. Pull & merge bookmarks (subcollection + users/{uid}.bookmarks)
            val cloudBookmarks = fetchCollection("${baseUrl()}/users/$uid/bookmarks", idToken, 100)
            val localBookmarks = local.optJSONArray("bookmarks") ?: JSONArray()
            val bmMap = LinkedHashMap<String, JSONObject>()
            val userBookmarksArr = userDoc?.optJSONArray("bookmarks")
            if (userBookmarksArr != null) {
                for (i in 0 until userBookmarksArr.length()) {
                    val raw = userBookmarksArr.optString(i).trim()
                    val parts = raw.split(":", limit = 3)
                    if (parts.size >= 2) {
                        val subj = parts[0].trim()
                        val chId = parts[1].trim().toIntOrNull() ?: continue
                        val id = "${subj}_$chId"
                        bmMap[id] = JSONObject().apply {
                            put("id", id)
                            put("subjectId", subj)
                            put("chapterId", chId)
                            put("title", parts.getOrNull(2)?.trim().orEmpty())
                        }
                    }
                }
            }
            for (b in cloudBookmarks) {
                val id = b.optString("id").ifBlank { b.optString("_docId") }
                if (id.isNotBlank()) bmMap[id] = b
            }
            for (i in 0 until localBookmarks.length()) {
                val b = localBookmarks.optJSONObject(i) ?: continue
                val id = b.optString("id").ifBlank { "${b.optString("subjectId")}_${b.optString("chapterId")}" }
                if (id.isNotBlank()) bmMap[id] = b
            }
            val mergedBookmarks = JSONArray()
            bmMap.values.take(100).forEach { mergedBookmarks.put(it) }

            // 5. Push merged summary + recent items to Firestore
            val summaryFields = JSONObject().apply {
                put("xp", mergedXp)
                put("streak", mergedStreak)
                put("updatedAt", System.currentTimeMillis())
                put("completedCount", mergedChapters.length())
                put("testCount", mergedTests.length())
                put("bookmarkCount", mergedBookmarks.length())
            }
            patchDoc("${baseUrl()}/users/$uid/vault_state/summary", idToken, summaryFields)

            // Sync lightweight progress fields to users/{uid} (shared schema with Web)
            if (userDoc != null) {
                val completedList = JSONArray()
                val mKeys = mergedChapters.keys()
                while (mKeys.hasNext() && completedList.length() < 500) {
                    completedList.put(mKeys.next())
                }
                val recentScoresArr = JSONArray()
                for (i in 0 until minOf(mergedTests.length(), 20)) {
                    val t = mergedTests.optJSONObject(i) ?: continue
                    recentScoresArr.put(JSONObject().apply {
                        put("id", t.optString("id").take(48))
                        put("subject", t.optString("subjectId").take(32))
                        put("score", t.optInt("score", 0))
                        put("total", maxOf(1, t.optInt("maxMarks", 1)))
                        put("pct", t.optInt("percentage", 0).coerceIn(0, 100))
                        put("date", t.optString("timestampIso").take(19))
                    })
                }
                val compactBookmarksArr = JSONArray()
                for (i in 0 until minOf(mergedBookmarks.length(), 200)) {
                    val b = mergedBookmarks.optJSONObject(i) ?: continue
                    val entry = "${b.optString("subjectId")}:${b.optInt("chapterId", 0)}:${b.optString("title")}".take(80)
                    compactBookmarksArr.put(entry)
                }
                val userPatch = JSONObject().apply {
                    put("completedChapters", completedList)
                    put("xp", mergedXp)
                    put("streak", maxOf(1, mergedStreak))
                    put("recentTestScores", recentScoresArr)
                    put("bookmarks", compactBookmarksArr)
                }
                commitUserProgressDoc(projectId, uid, idToken, userPatch)
            }

            // Push up to 25 recent local chapter_progress entries
            val pushKeys = mergedChapters.keys()
            var chCount = 0
            while (pushKeys.hasNext() && chCount < 25) {
                val k = pushKeys.next()
                val obj = mergedChapters.optJSONObject(k) ?: continue
                val safeKey = k.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(80)
                if (safeKey.isNotBlank()) {
                    patchDoc("${baseUrl()}/users/$uid/chapter_progress/$safeKey", idToken, obj)
                    chCount++
                }
            }

            // Push up to 20 recent test_history entries
            for (i in 0 until minOf(mergedTests.length(), 20)) {
                val t = mergedTests.optJSONObject(i) ?: continue
                val rawId = t.optString("id").ifBlank { "t_$i" }
                val safeId = rawId.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(80)
                patchDoc("${baseUrl()}/users/$uid/test_history/$safeId", idToken, t)
            }

            // Push up to 40 bookmarks
            for (i in 0 until minOf(mergedBookmarks.length(), 40)) {
                val b = mergedBookmarks.optJSONObject(i) ?: continue
                val rawId = b.optString("id").ifBlank { "${b.optString("subjectId")}_${b.optString("chapterId")}" }
                val safeId = rawId.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(80)
                if (safeId.isNotBlank()) {
                    patchDoc("${baseUrl()}/users/$uid/bookmarks/$safeId", idToken, b)
                }
            }

            val mergedSnapshot = JSONObject().apply {
                put("xp", mergedXp)
                put("streak", mergedStreak)
                put("chapterProgress", mergedChapters)
                put("testHistory", mergedTests)
                put("bookmarks", mergedBookmarks)
                put("syncedAt", System.currentTimeMillis())
            }.toString()

            EncryptedAuthPrefs.saveCloudVaultSnapshot(context, uid, mergedSnapshot)

            Result.success(mergedSnapshot)
        } catch (ex: Exception) {
            if (BuildConfig.DEBUG) {
                Log.e(TAG, "Cloud sync failed", ex)
            } else {
                Log.e(TAG, "Cloud sync failed (${ex.javaClass.simpleName})")
            }
            Result.failure(ex)
        }
    }

    private fun fetchDoc(urlStr: String, idToken: String): JSONObject? {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            setRequestProperty("Authorization", "Bearer $idToken")
            connectTimeout = 10000
            readTimeout = 10000
        }
        try {
            val code = conn.responseCode
            if (code == 404) return null
            val text = (if (code in 200..299) conn.inputStream else conn.errorStream)
                ?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }
                .orEmpty()
            if (code !in 200..299) {
                throw IllegalStateException("GET ${safeDocLabel(urlStr)} failed ($code)")
            }
            val doc = JSONObject(text)
            return decodeFields(doc.optJSONObject("fields") ?: JSONObject())
        } finally {
            conn.disconnect()
        }
    }

    private fun fetchCollection(urlStr: String, idToken: String, pageSize: Int): List<JSONObject> {
        val out = ArrayList<JSONObject>()
        var pageToken = ""
        var pages = 0
        do {
            val sep = if (urlStr.contains("?")) "&" else "?"
            val fullUrl = buildString {
                append(urlStr).append(sep).append("pageSize=").append(pageSize)
                if (pageToken.isNotBlank()) {
                    append("&pageToken=").append(URLEncoder.encode(pageToken, "UTF-8"))
                }
            }
            val conn = (URL(fullUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $idToken")
                connectTimeout = 10000
                readTimeout = 10000
            }
            try {
                val code = conn.responseCode
                if (code == 404) return out
                val text = (if (code in 200..299) conn.inputStream else conn.errorStream)
                    ?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }
                    .orEmpty()
                if (code !in 200..299) {
                    throw IllegalStateException("LIST ${safeDocLabel(urlStr)} failed ($code)")
                }
                val root = JSONObject(text)
                val docs = root.optJSONArray("documents")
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
                pageToken = root.optString("nextPageToken", "").trim()
                pages++
            } finally {
                conn.disconnect()
            }
        } while (pageToken.isNotBlank() && pages < 20)
        return out
    }

    private fun safeDocLabel(urlStr: String): String {
        val relative = urlStr.substringAfter("/documents/", urlStr)
        return CrashLog.redactSensitiveText(relative).substringBefore("?")
    }

    private fun patchDoc(urlStr: String, idToken: String, data: JSONObject) {
        val body = JSONObject().put("fields", encodeFields(data)).toString()
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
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
                if (BuildConfig.DEBUG) {
                    val err = conn.errorStream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } }.orEmpty()
                    Log.w(TAG, "PATCH ${safeDocLabel(urlStr)} failed ($code): ${CrashLog.redactSensitiveText(err).take(300)}")
                } else {
                    runCatching { conn.errorStream?.close() }
                    Log.w(TAG, "PATCH ${safeDocLabel(urlStr)} failed ($code)")
                }
                throw IllegalStateException("PATCH ${safeDocLabel(urlStr)} failed ($code)")
            }
        } finally {
            conn.disconnect()
        }
    }

    private fun commitUserProgressDoc(projectId: String, uid: String, idToken: String, data: JSONObject) {
        val docName = "projects/$projectId/databases/(default)/documents/users/$uid"
        val fieldPaths = JSONArray().apply {
            put("completedChapters")
            put("xp")
            put("streak")
            put("recentTestScores")
            put("bookmarks")
        }
        val write = JSONObject().apply {
            put("update", JSONObject().apply {
                put("name", docName)
                put("fields", encodeFields(data))
            })
            put("updateMask", JSONObject().put("fieldPaths", fieldPaths))
            put("updateTransforms", JSONArray().put(JSONObject().apply {
                put("fieldPath", "updatedAt")
                put("setToServerValue", "REQUEST_TIME")
            }))
        }
        val body = JSONObject().put("writes", JSONArray().put(write)).toString()
        val urlStr = "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents:commit"
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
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
                Log.w(TAG, "commitUserProgressDoc failed ($code)")
                throw IllegalStateException("commitUserProgressDoc failed ($code)")
            }
        } finally {
            conn.disconnect()
        }
    }

    private fun encodeFields(obj: JSONObject): JSONObject {
        val fields = JSONObject()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            if (k.startsWith("_")) continue
            val v = obj.opt(k) ?: continue
            fields.put(k, encodeValue(v))
        }
        return fields
    }

    private fun encodeValue(v: Any): JSONObject {
        return when (v) {
            is Boolean -> JSONObject().put("booleanValue", v)
            is Int -> JSONObject().put("integerValue", v.toString())
            is Long -> JSONObject().put("integerValue", v.toString())
            is Double -> JSONObject().put("doubleValue", v)
            is Float -> JSONObject().put("doubleValue", v.toDouble())
            is JSONArray -> {
                val values = JSONArray()
                for (i in 0 until v.length()) {
                    val item = v.opt(i) ?: continue
                    values.put(encodeValue(item))
                }
                JSONObject().put("arrayValue", JSONObject().put("values", values))
            }
            is JSONObject -> JSONObject().put("mapValue", JSONObject().put("fields", encodeFields(v)))
            else -> JSONObject().put("stringValue", v.toString())
        }
    }

    private fun decodeValue(vObj: JSONObject): Any? {
        return when {
            vObj.has("stringValue") -> vObj.optString("stringValue")
            vObj.has("integerValue") -> vObj.optString("integerValue").toLongOrNull() ?: 0L
            vObj.has("doubleValue") -> vObj.optDouble("doubleValue", 0.0)
            vObj.has("booleanValue") -> vObj.optBoolean("booleanValue", false)
            vObj.has("arrayValue") -> {
                val arr = JSONArray()
                val values = vObj.optJSONObject("arrayValue")?.optJSONArray("values")
                if (values != null) {
                    for (i in 0 until values.length()) {
                        val item = values.optJSONObject(i)?.let { decodeValue(it) } ?: continue
                        arr.put(item)
                    }
                }
                arr
            }
            vObj.has("mapValue") -> {
                val fields = vObj.optJSONObject("mapValue")?.optJSONObject("fields") ?: JSONObject()
                decodeFields(fields)
            }
            else -> null
        }
    }

    private fun decodeFields(fields: JSONObject): JSONObject {
        val out = JSONObject()
        val keys = fields.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            val vObj = fields.optJSONObject(k) ?: continue
            val decoded = decodeValue(vObj)
            if (decoded != null) out.put(k, decoded)
        }
        return out
    }
}
