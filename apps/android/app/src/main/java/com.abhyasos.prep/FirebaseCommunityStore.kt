package com.abhyasos.prep

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

/**
 * Local offline cache + authenticated Firestore REST sync for community events,
 * leaderboards, and Master Owner controls on Android.
 *
 * Uses the same authenticated Firestore REST pattern as AdminPanelManager
 * (Firebase ID token + server-enforced firestore.rules). Local cache remains
 * the offline fallback whenever unconfigured, signed out, or offline.
 */
object FirebaseCommunityStore {

    fun isConfigured(@Suppress("UNUSED_PARAMETER") context: Context): Boolean =
        BuildConfig.FIREBASE_PROJECT_ID.trim().isNotBlank()

    private fun baseDocPath(): String =
        "projects/${BuildConfig.FIREBASE_PROJECT_ID.trim()}/databases/(default)/documents"

    private fun baseUrl(): String =
        "https://firestore.googleapis.com/v1/${baseDocPath()}"

    private suspend fun fetchFreshIdToken(context: Context): String? = withContext(Dispatchers.IO) {
        runCatching {
            GoogleSignInManager.ensureFreshIdToken(context)
        }.getOrNull()?.takeIf { it.isNotBlank() }
    }

    private fun firestoreJsonToPlain(value: JSONObject?): Any? {
        if (value == null) return null
        return when {
            value.has("stringValue") -> value.optString("stringValue")
            value.has("integerValue") -> value.optString("integerValue").toLongOrNull() ?: 0L
            value.has("doubleValue") -> value.optDouble("doubleValue", 0.0)
            value.has("booleanValue") -> value.optBoolean("booleanValue", false)
            value.has("timestampValue") -> value.optString("timestampValue")
            value.has("nullValue") -> JSONObject.NULL
            value.has("mapValue") -> {
                val fields = value.optJSONObject("mapValue")?.optJSONObject("fields") ?: JSONObject()
                val out = JSONObject()
                val keys = fields.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    out.put(k, firestoreJsonToPlain(fields.optJSONObject(k)) ?: JSONObject.NULL)
                }
                out
            }
            value.has("arrayValue") -> {
                val arr = value.optJSONObject("arrayValue")?.optJSONArray("values") ?: JSONArray()
                val out = JSONArray()
                for (i in 0 until arr.length()) {
                    out.put(firestoreJsonToPlain(arr.optJSONObject(i)) ?: JSONObject.NULL)
                }
                out
            }
            else -> null
        }
    }

    private fun parseDocumentFields(doc: JSONObject): JSONObject {
        val fields = doc.optJSONObject("fields") ?: return JSONObject()
        val out = JSONObject()
        val keys = fields.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            out.put(k, firestoreJsonToPlain(fields.optJSONObject(k)) ?: JSONObject.NULL)
        }
        return out
    }

    private fun plainToFirestoreValue(v: Any?): JSONObject {
        return when (v) {
            null, JSONObject.NULL -> JSONObject().put("nullValue", JSONObject.NULL)
            is Boolean -> JSONObject().put("booleanValue", v)
            is Int -> JSONObject().put("integerValue", v.toString())
            is Long -> JSONObject().put("integerValue", v.toString())
            is Double -> JSONObject().put("doubleValue", v)
            is Float -> JSONObject().put("doubleValue", v.toDouble())
            else -> JSONObject().put("stringValue", v.toString())
        }
    }

    private fun restGetDoc(pathSuffix: String, idToken: String?): JSONObject? {
        val conn = (URL("${baseUrl()}/$pathSuffix").openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 8_000
            readTimeout = 8_000
            if (!idToken.isNullOrBlank()) setRequestProperty("Authorization", "Bearer $idToken")
        }
        return try {
            if (conn.responseCode !in 200..299) null
            else parseDocumentFields(JSONObject(conn.inputStream.bufferedReader().use { it.readText() }))
        } finally {
            conn.disconnect()
        }
    }

    private fun restRunTopperShowcaseQuery(idToken: String?): List<JSONObject>? {
        val conn = (URL("${baseUrl()}:runQuery").openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 8_000
            readTimeout = 10_000
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
            if (!idToken.isNullOrBlank()) setRequestProperty("Authorization", "Bearer $idToken")
        }
        val queryBody = JSONObject().put(
            "structuredQuery",
            JSONObject()
                .put("from", JSONArray().put(JSONObject().put("collectionId", "topper_showcase")))
                .put(
                    "where",
                    JSONObject().put(
                        "compositeFilter",
                        JSONObject()
                            .put("op", "AND")
                            .put(
                                "filters",
                                JSONArray()
                                    .put(
                                        JSONObject().put(
                                            "fieldFilter",
                                            JSONObject()
                                                .put("field", JSONObject().put("fieldPath", "badgeUnlocked"))
                                                .put("op", "EQUAL")
                                                .put("value", JSONObject().put("booleanValue", true))
                                        )
                                    )
                                    .put(
                                        JSONObject().put(
                                            "fieldFilter",
                                            JSONObject()
                                                .put("field", JSONObject().put("fieldPath", "publicNotesConfig"))
                                                .put("op", "IS_NULL")
                                        )
                                    )
                            )
                    )
                )
                .put("limit", 50)
        )
        return try {
            conn.outputStream.bufferedWriter().use { it.write(queryBody.toString()) }
            if (conn.responseCode !in 200..299) return null
            val arr = JSONArray(conn.inputStream.bufferedReader().use { it.readText() })
            val out = ArrayList<JSONObject>()
            for (i in 0 until arr.length()) {
                val doc = arr.optJSONObject(i)?.optJSONObject("document") ?: continue
                out.add(parseDocumentFields(doc))
            }
            out
        } finally {
            conn.disconnect()
        }
    }

    private fun restCommitDoc(
        docPathSuffix: String,
        idToken: String,
        fieldsMap: Map<String, Any?>,
        serverTimestampFields: List<String> = listOf("updatedAt"),
    ): Boolean {
        val fieldsJson = JSONObject()
        fieldsMap.forEach { (k, v) -> fieldsJson.put(k, plainToFirestoreValue(v)) }
        val fieldTransforms = JSONArray()
        serverTimestampFields.forEach { f ->
            fieldTransforms.put(
                JSONObject()
                    .put("fieldPath", f)
                    .put("setToServerValue", "REQUEST_TIME")
            )
        }
        val write = JSONObject().put(
            "update",
            JSONObject()
                .put("name", "${baseDocPath()}/$docPathSuffix")
                .put("fields", fieldsJson)
        )
        if (fieldTransforms.length() > 0) {
            write.put("updateTransforms", fieldTransforms)
        }
        val commitBody = JSONObject().put("writes", JSONArray().put(write))
        val conn = (URL("${baseUrl()}:commit").openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 8_000
            readTimeout = 10_000
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
            setRequestProperty("Authorization", "Bearer $idToken")
        }
        return try {
            conn.outputStream.bufferedWriter().use { it.write(commitBody.toString()) }
            conn.responseCode in 200..299
        } finally {
            conn.disconnect()
        }
    }

    fun hasOwnerPinConfigured(context: Context): Boolean {
        return BuildConfig.MASTER_OWNER_PIN_HASH.isNotBlank() ||
            AppPreferences.getOwnerPinHash(context).isNotBlank()
    }

    fun setLocalOwnerPin(context: Context, pin: String) {
        val clean = pin.trim()
        if (clean.length < 4) return
        val saltBytes = ByteArray(16)
        SecureRandom().nextBytes(saltBytes)
        val salt = saltBytes.joinToString("") { "%02x".format(it) }
        val hash = sha256Hex("$salt:$clean")
        AppPreferences.setOwnerPinCredentials(context, salt, hash)
    }

    fun verifyOwnerPin(context: Context, pin: String): Boolean {
        val clean = pin.trim()
        if (clean.isBlank()) return false
        val buildHash = BuildConfig.MASTER_OWNER_PIN_HASH.trim().lowercase(Locale.US)
        if (buildHash.isNotBlank() && sha256Hex(clean) == buildHash) {
            return true
        }
        val localHash = AppPreferences.getOwnerPinHash(context).trim().lowercase(Locale.US)
        if (localHash.isBlank()) return false
        val salt = AppPreferences.getOwnerPinSalt(context).trim()
        val computed = if (salt.isNotBlank()) sha256Hex("$salt:$clean") else sha256Hex(clean)
        return computed == localHash
    }

    private fun sha256Hex(value: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    fun getStudentIdentityJson(context: Context): String {
        val appCtx = context.applicationContext
        val configured = isConfigured(appCtx)
        val signedIn = GoogleSignInManager.currentUser(appCtx) != null
        return JSONObject().apply {
            put("deviceUuid", AppPreferences.getOrCreateDeviceUuid(appCtx))
            put("studentName", AppPreferences.getStudentName(appCtx))
            put("district", AppPreferences.getStudentDistrict(appCtx))
            put("firebaseConfigured", configured)
            put("localCacheOnly", !configured || !signedIn)
            GoogleSignInManager.currentUser(appCtx)?.let { gu ->
                put("googleUid", gu.uid)
                put("googleEmail", gu.email)
                put("googleDisplayName", gu.displayName)
                val admin = GoogleSignInManager.isAdmin(appCtx)
                val role = GoogleSignInManager.getResolvedUserRole(appCtx)
                put("isAdmin", admin)
                put("role", role)
            }
        }.toString()
    }

    suspend fun submitOrQueueTestResult(context: Context, rawPayloadJson: String): JSONObject = withContext(Dispatchers.IO) {
        val appCtx = context.applicationContext
        val input = runCatching { JSONObject(rawPayloadJson) }.getOrDefault(JSONObject())
        val uuid = AppPreferences.getOrCreateDeviceUuid(appCtx)
        val name = input.optString("studentName").ifBlank { AppPreferences.getStudentName(appCtx) }.take(36)
        val district = input.optString("district").ifBlank { AppPreferences.getStudentDistrict(appCtx) }.take(48)
        val modeTag = input.optString("modeTag", "practice").take(32)
        val nowIso = utcIsoNow()

        val gu = GoogleSignInManager.currentUser(appCtx)
        val badgesArr = input.optJSONArray("badges")
        val badgesCount = if (input.has("badgesCount")) {
            input.optInt("badgesCount", 0).coerceAtLeast(0)
        } else {
            badgesArr?.length() ?: 0
        }
        val streakDays = input.optInt("streakDays", 0).coerceIn(0, 3650)
        val totalXp = input.optDouble("totalXp", input.optDouble("score", 0.0)).coerceAtLeast(0.0)

        val entry = JSONObject().apply {
            put("id", "fb_loc_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(6)}")
            put("device_uuid", uuid)
            if (gu != null && gu.uid.isNotBlank()) put("uid", gu.uid)
            put("student_name", name)
            put("district", district)
            put("subject_id", input.optString("subjectId", "biology").take(32))
            put("event_id", input.optString("eventId").ifBlank { JSONObject.NULL })
            put("mode_tag", modeTag)
            put("score", input.optDouble("score", 0.0).coerceAtLeast(0.0))
            if (modeTag.startsWith("xp:")) {
                put("total_xp", totalXp)
                put("composite_xp", totalXp)
            }
            put("streak_days", streakDays)
            put("badges_count", badgesCount)
            put("max_marks", input.optDouble("maxMarks", 70.0).coerceAtLeast(1.0))
            put("accuracy_pct", input.optInt("accuracyPct", 0).coerceIn(0, 100))
            put("duration_sec", input.optInt("durationSec", 0).coerceAtLeast(0))
            put("created_at", nowIso)
        }

        val cached = runCatching { JSONArray(AppPreferences.getCachedLeaderboardJson(appCtx)) }.getOrDefault(JSONArray())
        val updated = JSONArray()
        updated.put(entry)
        for (i in 0 until cached.length()) {
            val item = cached.optJSONObject(i) ?: continue
            val itemIsMe = item.optString("device_uuid") == uuid ||
                (gu != null && gu.uid.isNotBlank() && (item.optString("device_uuid") == gu.uid || item.optString("uid") == gu.uid))
            if (modeTag.startsWith("xp:") && itemIsMe && item.optString("mode_tag").startsWith("xp:")) {
                continue
            }
            if (updated.length() < 200) updated.put(item)
        }
        AppPreferences.saveCachedLeaderboardJson(appCtx, updated.toString())

        var syncedCloud = false
        if (isConfigured(appCtx) && gu != null && gu.uid.isNotBlank()) {
            val token = fetchFreshIdToken(appCtx)
            if (token != null) {
                val role = GoogleSignInManager.getResolvedUserRole(appCtx).ifBlank { "student" }
                val avgScore = input.optInt("accuracyPct", 0).coerceIn(0, 100)
                val rosterOk = runCatching {
                    restCommitDoc(
                        "district_roster/${gu.uid}",
                        token,
                        mapOf(
                            "uid" to gu.uid,
                            "name" to name.ifBlank { "Student" },
                            "district" to district,
                            "state" to "Bihar",
                            "role" to role,
                            "avgScore" to avgScore,
                            "totalXp" to totalXp.toLong(),
                            "badgesCount" to badgesCount,
                            "streakDays" to streakDays,
                            "completedChapters" to input.optInt("completedChapters", 0).coerceAtLeast(0),
                            "testsCount" to input.optInt("testsCount", 1).coerceAtLeast(0),
                            "storageMode" to "cloud_sync",
                        ),
                    )
                }.getOrDefault(false)
                var topperOk = false
                if (role == "topper" || role == "admin" || role == "super_admin" || role == "owner") {
                    topperOk = runCatching {
                        restCommitDoc(
                            "topper_showcase/${gu.uid}",
                            token,
                            mapOf(
                                "uid" to gu.uid,
                                "name" to name.ifBlank { "Topper" },
                                "district" to district,
                                "state" to "Bihar",
                                "avgScore" to avgScore,
                                "totalXp" to totalXp.toLong(),
                                "badgesCount" to badgesCount,
                                "streakDays" to streakDays,
                                "badgeUnlocked" to true,
                            ),
                        )
                    }.getOrDefault(false)
                }
                syncedCloud = rosterOk || topperOk
            }
        }

        return@withContext JSONObject().apply {
            put("ok", true)
            put("source", if (syncedCloud) "firebase_cloud" else "firebase_local_cache")
            put("firebaseConfigured", isConfigured(appCtx))
            put("entry", entry)
        }
    }

    suspend fun fetchLeaderboard(
        context: Context,
        scope: String = "all",
        districtFilter: String = "all",
        eventId: String = ""
    ): JSONObject = withContext(Dispatchers.IO) {
        val appCtx = context.applicationContext
        val myUuid = AppPreferences.getOrCreateDeviceUuid(appCtx)
        val myUid = GoogleSignInManager.currentUser(appCtx)?.uid.orEmpty()
        val configured = isConfigured(appCtx)
        var remoteSynced = false
        if (configured) {
            val token = fetchFreshIdToken(appCtx)
            val remoteDocs = runCatching { restRunTopperShowcaseQuery(token) }.getOrNull()
            if (remoteDocs != null) {
                remoteSynced = true
                val existingLocal = runCatching { JSONArray(AppPreferences.getCachedLeaderboardJson(appCtx)) }.getOrDefault(JSONArray())
                val merged = JSONArray()
                val seenIds = HashSet<String>()
                val remoteUids = HashSet<String>()
                val localByUid = HashMap<String, JSONObject>()
                for (i in 0 until existingLocal.length()) {
                    val item = existingLocal.optJSONObject(i) ?: continue
                    val u = item.optString("uid").ifBlank { item.optString("device_uuid") }.trim()
                    if (u.isNotBlank() && item.optString("mode_tag").startsWith("xp:") && !localByUid.containsKey(u)) {
                        localByUid[u] = item
                    }
                }
                remoteDocs.forEach { d ->
                    val uid = d.optString("uid").trim()
                    if (uid.isBlank()) return@forEach
                    remoteUids.add(uid)
                    val rowId = "topper_$uid"
                    seenIds.add(rowId)
                    val localXpRow = localByUid[uid]
                    val remoteXp = d.optDouble("totalXp", localXpRow?.optDouble("total_xp", localXpRow.optDouble("score", 0.0)) ?: 0.0)
                    val remoteStreak = d.optInt("streakDays", localXpRow?.optInt("streak_days", 0) ?: 0)
                    val remoteBadges = d.optInt("badgesCount", localXpRow?.optInt("badges_count", 0) ?: 0)
                    val remoteModeTag = localXpRow?.optString("mode_tag")?.takeIf { it.startsWith("xp:") } ?: "topper"
                    merged.put(JSONObject().apply {
                        put("id", rowId)
                        put("uid", uid)
                        put("device_uuid", uid)
                        put("student_name", d.optString("name", localXpRow?.optString("student_name") ?: "Topper").take(36))
                        put("district", d.optString("district", localXpRow?.optString("district") ?: "Bihar").take(48))
                        put("subject_id", localXpRow?.optString("subject_id")?.ifBlank { "overall" } ?: "overall")
                        put("mode_tag", remoteModeTag)
                        put("score", if (remoteXp > 0.0) remoteXp else d.optDouble("avgScore", 0.0))
                        if (remoteXp > 0.0) {
                            put("total_xp", remoteXp)
                            put("composite_xp", remoteXp)
                        }
                        put("streak_days", remoteStreak)
                        put("badges_count", remoteBadges)
                        put("max_marks", if (remoteXp > 0.0) 1990.0 else 100.0)
                        put("accuracy_pct", d.optInt("avgScore", localXpRow?.optInt("accuracy_pct", 0) ?: 0).coerceIn(0, 100))
                        put("duration_sec", 0)
                        put("created_at", d.optString("updatedAt").ifBlank { utcIsoNow() })
                    })
                }
                for (i in 0 until existingLocal.length()) {
                    val item = existingLocal.optJSONObject(i) ?: continue
                    val id = item.optString("id")
                    val itemUid = item.optString("uid").ifBlank { item.optString("device_uuid") }
                    val dupXpMerged = item.optString("mode_tag").startsWith("xp:") &&
                        ((myUid.isNotBlank() && myUid in remoteUids && (itemUid == myUid || itemUid == myUuid)) || itemUid in remoteUids)
                    if (!id.startsWith("topper_") && !seenIds.contains(id) && !dupXpMerged && merged.length() < 200) {
                        merged.put(item)
                    }
                }
                AppPreferences.saveCachedLeaderboardJson(appCtx, merged.toString())
            }
        }
        val raw = runCatching { JSONArray(AppPreferences.getCachedLeaderboardJson(appCtx)) }.getOrDefault(JSONArray())
        val list = ArrayList<JSONObject>()
        val weekAgoMs = System.currentTimeMillis() - 7L * 86_400_000L

        for (i in 0 until raw.length()) {
            val row = raw.optJSONObject(i) ?: continue
            if (districtFilter.isNotBlank() && !districtFilter.equals("all", ignoreCase = true)) {
                if (!row.optString("district").equals(districtFilter, ignoreCase = true)) continue
            }
            val rowMode = row.optString("mode_tag")
            if (scope == "mega") {
                if (eventId.isNotBlank() && row.optString("event_id") != eventId) continue
                if (eventId.isBlank() && rowMode != "mega") continue
            } else {
                if (rowMode == "mega") continue
                if (scope == "weekly") {
                    val ts = parseIsoMs(row.optString("created_at"))
                    if (ts > 0L && ts < weekAgoMs) continue
                }
            }
            list.add(row)
        }

        list.sortWith(compareByDescending<JSONObject> { it.optDouble("composite_xp", it.optDouble("total_xp", it.optDouble("score", 0.0))) }
            .thenByDescending { it.optInt("accuracy_pct", 0) }
            .thenBy { it.optInt("duration_sec", 0) })

        val ranked = JSONArray()
        var myRank = -1
        var myEntry: JSONObject? = null
        list.take(100).forEachIndexed { idx, row ->
            val rank = idx + 1
            val rowDevice = row.optString("device_uuid")
            val rowUid = row.optString("uid")
            val isMe = rowDevice == myUuid || (myUid.isNotBlank() && (rowDevice == myUid || rowUid == myUid))
            val copy = JSONObject(row.toString()).apply {
                put("rank", rank)
                put("isMe", isMe)
            }
            if (isMe && myRank == -1) {
                myRank = rank
                myEntry = copy
            }
            ranked.put(copy)
        }

        return@withContext JSONObject().apply {
            put("source", if (remoteSynced) "firebase_cloud" else "local_cache_only")
            put("firebaseConfigured", configured)
            put("localCacheOnly", !remoteSynced)
            put("pendingQueueCount", 0)
            put("entries", ranked)
            put("myRank", myRank)
            put("myEntry", myEntry ?: JSONObject.NULL)
            put("myDeviceUuid", myUuid)
            put("myName", AppPreferences.getStudentName(appCtx))
            put("myDistrict", AppPreferences.getStudentDistrict(appCtx))
        }
    }

    suspend fun fetchLiveCommunityState(context: Context): JSONObject = withContext(Dispatchers.IO) {
        val appCtx = context.applicationContext
        val configured = isConfigured(appCtx)
        var remoteSynced = false
        if (configured) {
            val token = fetchFreshIdToken(appCtx)
            if (token != null) {
                val remoteEv = runCatching { restGetDoc("community_config/active_live_event", token) }.getOrNull()
                if (remoteEv != null) {
                    remoteSynced = true
                    AppPreferences.saveCachedLiveEventJson(appCtx, remoteEv.toString())
                }
                val remoteBc = runCatching { restGetDoc("community_config/broadcast_notice", token) }.getOrNull()
                if (remoteBc != null) {
                    remoteSynced = true
                    AppPreferences.saveCachedBroadcastNoticeJson(appCtx, remoteBc.toString())
                }
            }
        }
        val evObj = runCatching { JSONObject(AppPreferences.getCachedLiveEventJson(appCtx)) }.getOrNull()
        val activeEv = if (evObj != null && evObj.optBoolean("is_active", false)) evObj else null
        val mods = runCatching { JSONArray(AppPreferences.getCachedModularTestsJson(appCtx)) }.getOrDefault(JSONArray())
        val bcObj = runCatching { JSONObject(AppPreferences.getCachedBroadcastNoticeJson(appCtx)) }.getOrNull()
        val activeBc = if (bcObj != null && bcObj.optBoolean("is_active", false)) bcObj else null

        return@withContext JSONObject().apply {
            put("source", if (remoteSynced) "firebase_cloud" else "local_cache_only")
            put("firebaseConfigured", configured)
            put("localCacheOnly", !remoteSynced)
            put("modularTestsLocalOnly", true)
            put("activeLiveEvent", activeEv ?: JSONObject.NULL)
            put("modularTests", mods)
            put("broadcastNotice", activeBc ?: JSONObject.NULL)
        }
    }

    suspend fun publishLiveMegaTest(context: Context, payload: JSONObject): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
        val appCtx = context.applicationContext
        val stored = JSONObject(payload.toString()).apply {
            if (!has("id") || optString("id").isBlank()) put("id", "live_${System.currentTimeMillis()}")
            put("is_active", true)
            put("updated_at", utcIsoNow())
        }
        AppPreferences.saveCachedLiveEventJson(appCtx, stored.toString())
        val token = if (isConfigured(appCtx)) fetchFreshIdToken(appCtx) else null
        if (token != null) {
            restCommitDoc(
                "community_config/active_live_event",
                token,
                mapOf(
                    "id" to stored.optString("id"),
                    "title" to stored.optString("title", "Live Mega Test").take(120),
                    "subject_id" to stored.optString("subject_id", stored.optString("subjectId", "all")).take(32),
                    "is_active" to true,
                ),
                )
            }
        }
    }

    suspend fun closeActiveLiveMegaTest(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val appCtx = context.applicationContext
            AppPreferences.saveCachedLiveEventJson(appCtx, "{}")
            val token = if (isConfigured(appCtx)) fetchFreshIdToken(appCtx) else null
            if (token != null) {
                restCommitDoc(
                    "community_config/active_live_event",
                    token,
                    mapOf("is_active" to false),
                )
            }
        }
    }

    fun publishModularTest(context: Context, payload: JSONObject): Result<Unit> = runCatching {
        val appCtx = context.applicationContext
        val mods = runCatching { JSONArray(AppPreferences.getCachedModularTestsJson(appCtx)) }.getOrDefault(JSONArray())
        val stored = JSONObject(payload.toString()).apply {
            if (!has("id") || optString("id").isBlank()) put("id", "mod_${System.currentTimeMillis()}")
            put("is_active", true)
        }
        val next = JSONArray().apply { put(stored) }
        for (i in 0 until mods.length()) {
            if (next.length() < 25) next.put(mods.get(i))
        }
        AppPreferences.saveCachedModularTestsJson(appCtx, next.toString())
    }

    suspend fun publishBroadcastNotice(context: Context, title: String, message: String, active: Boolean): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val appCtx = context.applicationContext
            val token = if (isConfigured(appCtx)) fetchFreshIdToken(appCtx) else null
            if (!active) {
                AppPreferences.saveCachedBroadcastNoticeJson(appCtx, "{}")
                if (token != null) {
                    restCommitDoc(
                        "community_config/broadcast_notice",
                        token,
                        mapOf("is_active" to false),
                    )
                }
            } else {
                val id = "bc_${System.currentTimeMillis()}"
                val obj = JSONObject().apply {
                    put("id", id)
                    put("title", title.take(120))
                    put("message", message.take(500))
                    put("is_active", true)
                }
                AppPreferences.saveCachedBroadcastNoticeJson(appCtx, obj.toString())
                if (token != null) {
                    restCommitDoc(
                        "community_config/broadcast_notice",
                        token,
                        mapOf(
                            "id" to id,
                            "title" to title.take(120),
                            "message" to message.take(500),
                            "is_active" to true,
                        ),
                    )
                }
            }
        }
    }

    fun deleteLeaderboardEntry(context: Context, entryId: String): Result<Unit> = runCatching {
        val appCtx = context.applicationContext
        val raw = runCatching { JSONArray(AppPreferences.getCachedLeaderboardJson(appCtx)) }.getOrDefault(JSONArray())
        val next = JSONArray()
        for (i in 0 until raw.length()) {
            val item = raw.optJSONObject(i) ?: continue
            if (item.optString("id") != entryId) next.put(item)
        }
        AppPreferences.saveCachedLeaderboardJson(appCtx, next.toString())
    }

    private fun utcIsoNow(): String {
        val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
        fmt.timeZone = TimeZone.getTimeZone("UTC")
        return fmt.format(Date())
    }

    private fun parseIsoMs(raw: String): Long {
        if (raw.isBlank()) return 0L
        return runCatching {
            val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
            fmt.timeZone = TimeZone.getTimeZone("UTC")
            fmt.parse(raw)?.time ?: 0L
        }.getOrDefault(0L)
    }
}
