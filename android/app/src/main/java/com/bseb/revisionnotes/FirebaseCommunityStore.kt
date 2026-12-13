package com.bseb.revisionnotes

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.security.SecureRandom
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

/**
 * Local offline cache and native bridge store for community events, leaderboards,
 * and Master Owner controls on Android. Cloud sync is handled strictly via the
 * Pure Firebase Distributed Architecture in WebView / browser runtimes (zero Supabase).
 */
object FirebaseCommunityStore {

    fun isConfigured(@Suppress("UNUSED_PARAMETER") context: Context): Boolean = true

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
        return JSONObject().apply {
            put("deviceUuid", AppPreferences.getOrCreateDeviceUuid(appCtx))
            put("studentName", AppPreferences.getStudentName(appCtx))
            put("district", AppPreferences.getStudentDistrict(appCtx))
            put("firebaseConfigured", true)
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

    fun submitOrQueueTestResult(context: Context, rawPayloadJson: String): JSONObject {
        val appCtx = context.applicationContext
        val input = runCatching { JSONObject(rawPayloadJson) }.getOrDefault(JSONObject())
        val uuid = AppPreferences.getOrCreateDeviceUuid(appCtx)
        val name = input.optString("studentName").ifBlank { AppPreferences.getStudentName(appCtx) }.take(36)
        val district = input.optString("district").ifBlank { AppPreferences.getStudentDistrict(appCtx) }.take(48)
        val modeTag = input.optString("modeTag", "practice").take(32)
        val nowIso = utcIsoNow()

        val entry = JSONObject().apply {
            put("id", "fb_loc_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(6)}")
            put("device_uuid", uuid)
            put("student_name", name)
            put("district", district)
            put("subject_id", input.optString("subjectId", "biology").take(32))
            put("event_id", input.optString("eventId").ifBlank { JSONObject.NULL })
            put("mode_tag", modeTag)
            put("score", input.optDouble("score", 0.0).coerceAtLeast(0.0))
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
            if (modeTag.startsWith("xp:") && item.optString("device_uuid") == uuid && item.optString("mode_tag").startsWith("xp:")) {
                continue
            }
            if (updated.length() < 200) updated.put(item)
        }
        AppPreferences.saveCachedLeaderboardJson(appCtx, updated.toString())

        return JSONObject().apply {
            put("ok", true)
            put("source", "firebase_local_cache")
            put("entry", entry)
        }
    }

    fun fetchLeaderboard(
        context: Context,
        scope: String = "all",
        districtFilter: String = "all",
        eventId: String = ""
    ): JSONObject {
        val appCtx = context.applicationContext
        val myUuid = AppPreferences.getOrCreateDeviceUuid(appCtx)
        val raw = runCatching { JSONArray(AppPreferences.getCachedLeaderboardJson(appCtx)) }.getOrDefault(JSONArray())
        val list = ArrayList<JSONObject>()
        val weekAgoMs = System.currentTimeMillis() - 7L * 86_400_000L

        for (i in 0 until raw.length()) {
            val row = raw.optJSONObject(i) ?: continue
            if (districtFilter.isNotBlank() && !districtFilter.equals("all", ignoreCase = true)) {
                if (!row.optString("district").equals(districtFilter, ignoreCase = true)) continue
            }
            if (scope == "mega") {
                if (eventId.isNotBlank() && row.optString("event_id") != eventId) continue
                if (eventId.isBlank() && row.optString("mode_tag") != "mega") continue
            } else if (scope == "weekly") {
                val ts = parseIsoMs(row.optString("created_at"))
                if (ts > 0L && ts < weekAgoMs) continue
            }
            list.add(row)
        }

        list.sortWith(compareByDescending<JSONObject> { it.optDouble("score", 0.0) }
            .thenByDescending { it.optInt("accuracy_pct", 0) }
            .thenBy { it.optInt("duration_sec", 0) })

        val ranked = JSONArray()
        var myRank = -1
        var myEntry: JSONObject? = null
        list.take(100).forEachIndexed { idx, row ->
            val rank = idx + 1
            val isMe = row.optString("device_uuid") == myUuid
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

        return JSONObject().apply {
            put("source", "firebase_local_cache")
            put("firebaseConfigured", true)
            put("pendingQueueCount", 0)
            put("entries", ranked)
            put("myRank", myRank)
            put("myEntry", myEntry ?: JSONObject.NULL)
            put("myDeviceUuid", myUuid)
            put("myName", AppPreferences.getStudentName(appCtx))
            put("myDistrict", AppPreferences.getStudentDistrict(appCtx))
        }
    }

    fun fetchLiveCommunityState(context: Context): JSONObject {
        val appCtx = context.applicationContext
        val evObj = runCatching { JSONObject(AppPreferences.getCachedLiveEventJson(appCtx)) }.getOrNull()
        val activeEv = if (evObj != null && evObj.optBoolean("is_active", false)) evObj else null
        val mods = runCatching { JSONArray(AppPreferences.getCachedModularTestsJson(appCtx)) }.getOrDefault(JSONArray())
        val bcObj = runCatching { JSONObject(AppPreferences.getCachedBroadcastNoticeJson(appCtx)) }.getOrNull()
        val activeBc = if (bcObj != null && bcObj.optBoolean("is_active", false)) bcObj else null

        return JSONObject().apply {
            put("source", "firebase_local_cache")
            put("firebaseConfigured", true)
            put("activeLiveEvent", activeEv ?: JSONObject.NULL)
            put("modularTests", mods)
            put("broadcastNotice", activeBc ?: JSONObject.NULL)
        }
    }

    fun publishLiveMegaTest(context: Context, payload: JSONObject): Result<Unit> = runCatching {
        val appCtx = context.applicationContext
        val stored = JSONObject(payload.toString()).apply {
            if (!has("id") || optString("id").isBlank()) put("id", "live_${System.currentTimeMillis()}")
            put("is_active", true)
            put("updated_at", utcIsoNow())
        }
        AppPreferences.saveCachedLiveEventJson(appCtx, stored.toString())
    }

    fun closeActiveLiveMegaTest(context: Context): Result<Unit> = runCatching {
        AppPreferences.saveCachedLiveEventJson(context.applicationContext, "{}")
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

    fun publishBroadcastNotice(context: Context, title: String, message: String, active: Boolean): Result<Unit> = runCatching {
        val appCtx = context.applicationContext
        if (!active) {
            AppPreferences.saveCachedBroadcastNoticeJson(appCtx, "{}")
        } else {
            val obj = JSONObject().apply {
                put("id", "bc_${System.currentTimeMillis()}")
                put("title", title.take(120))
                put("message", message.take(500))
                put("is_active", true)
            }
            AppPreferences.saveCachedBroadcastNoticeJson(appCtx, obj.toString())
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
