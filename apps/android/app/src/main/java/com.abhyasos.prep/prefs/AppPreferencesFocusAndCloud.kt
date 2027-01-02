package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.Context
import java.util.Calendar
import org.json.JSONObject

fun AppPreferences.getDailyTargetGoal(context: Context): Int {
    val v = prefs(context).getInt(KEY_DAILY_TARGET_GOAL, 25)
    return v.coerceIn(10, 100)
}

fun AppPreferences.setDailyTargetGoal(context: Context, goal: Int) {
    prefs(context).edit().putInt(KEY_DAILY_TARGET_GOAL, goal.coerceIn(10, 100)).apply()
}

fun AppPreferences.isOnboardingDone(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_ONBOARDING_DONE, false)
}

fun AppPreferences.setOnboardingDone(context: Context, done: Boolean) {
    prefs(context).edit().putBoolean(KEY_ONBOARDING_DONE, done).apply()
}

fun AppPreferences.getStudentAvatar(context: Context): String {
    return prefs(context).getString(KEY_STUDENT_AVATAR, "scholar") ?: "scholar"
}

fun AppPreferences.setStudentAvatar(context: Context, avatarId: String) {
    val clean = avatarId.trim().ifBlank { "scholar" }.take(24)
    prefs(context).edit().putString(KEY_STUDENT_AVATAR, clean).apply()
}

fun AppPreferences.getTargetBoardScore(context: Context): Int {
    return prefs(context).getInt(KEY_TARGET_BOARD_SCORE, 90).coerceIn(60, 99)
}

fun AppPreferences.setTargetBoardScore(context: Context, score: Int) {
    prefs(context).edit().putInt(KEY_TARGET_BOARD_SCORE, score.coerceIn(60, 99)).apply()
    ExamCountdownWidgetProvider.updateAllWidgets(context)
}

fun AppPreferences.getAiModelTier(context: Context): String {
    val raw = prefs(context).getString(KEY_AI_MODEL_TIER, "lite") ?: "lite"
    return if (raw.equals("standard", ignoreCase = true)) "standard" else "lite"
}

fun AppPreferences.setAiModelTier(context: Context, tier: String) {
    val clean = if (tier.equals("standard", ignoreCase = true)) "standard" else "lite"
    prefs(context).edit().putString(KEY_AI_MODEL_TIER, clean).apply()
}

fun AppPreferences.isFocusShieldEnabled(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_FOCUS_SHIELD_ENABLED, false)
}

fun AppPreferences.setFocusShieldEnabled(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(KEY_FOCUS_SHIELD_ENABLED, enabled).apply()
    FocusShieldTileService.requestTileUpdate(context)
}

fun AppPreferences.isBlockInstaReelsEnabled(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_BLOCK_INSTA_REELS, true)
}

fun AppPreferences.setBlockInstaReelsEnabled(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(KEY_BLOCK_INSTA_REELS, enabled).apply()
}

fun AppPreferences.isBlockYtShortsEnabled(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_BLOCK_YT_SHORTS, true)
}

fun AppPreferences.setBlockYtShortsEnabled(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(KEY_BLOCK_YT_SHORTS, enabled).apply()
}

fun AppPreferences.isBlockYtEntertainmentEnabled(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_BLOCK_YT_ENTERTAINMENT, true)
}

fun AppPreferences.setBlockYtEntertainmentEnabled(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(KEY_BLOCK_YT_ENTERTAINMENT, enabled).apply()
}

private fun AppPreferences.hashPinWithSalt(pin: String, salt: String): String {
    val md = java.security.MessageDigest.getInstance("SHA-256")
    val bytes = md.digest("$salt:$pin:bseb_focus_shield_v1".toByteArray(Charsets.UTF_8))
    return bytes.joinToString("") { "%02x".format(it) }
}

fun AppPreferences.hasFocusShieldPin(context: Context): Boolean {
    return !prefs(context).getString(KEY_FOCUS_SHIELD_PIN_HASH, null).isNullOrBlank()
}

fun AppPreferences.setFocusShieldPin(context: Context, rawPin: String?): Boolean {
    val clean = rawPin?.trim().orEmpty()
    if (clean.length !in 4..12) return false
    val rng = java.security.SecureRandom()
    val saltBytes = ByteArray(16)
    rng.nextBytes(saltBytes)
    val saltHex = saltBytes.joinToString("") { "%02x".format(it) }
    val hashHex = hashPinWithSalt(clean, saltHex)
    prefs(context).edit()
        .putString(KEY_FOCUS_SHIELD_PIN_SALT, saltHex)
        .putString(KEY_FOCUS_SHIELD_PIN_HASH, hashHex)
        .apply()
    return true
}

fun AppPreferences.verifyFocusShieldPin(context: Context, candidatePin: String?): Boolean {
    val clean = candidatePin?.trim().orEmpty()
    if (clean.isEmpty()) return false
    val sp = prefs(context)
    val savedHash = sp.getString(KEY_FOCUS_SHIELD_PIN_HASH, null).orEmpty()
    val savedSalt = sp.getString(KEY_FOCUS_SHIELD_PIN_SALT, null).orEmpty()
    if (savedHash.isBlank() || savedSalt.isBlank()) {
        // If user hasn't configured a custom PIN yet, allow default study key "2027"
        return clean == "2027"
    }
    val computed = hashPinWithSalt(clean, savedSalt)
    return java.security.MessageDigest.isEqual(
        computed.toByteArray(Charsets.UTF_8),
        savedHash.toByteArray(Charsets.UTF_8)
    )
}

fun AppPreferences.isFocusShieldAutoTimerEnabled(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_FOCUS_SHIELD_AUTO_TIMER, true)
}

fun AppPreferences.setFocusShieldAutoTimerEnabled(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(KEY_FOCUS_SHIELD_AUTO_TIMER, enabled).apply()
    FocusShieldTileService.requestTileUpdate(context)
}

fun AppPreferences.isFocusTimerActive(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_FOCUS_TIMER_ACTIVE, false)
}

fun AppPreferences.setFocusTimerActive(context: Context, active: Boolean) {
    prefs(context).edit().putBoolean(KEY_FOCUS_TIMER_ACTIVE, active).apply()
    FocusShieldTileService.requestTileUpdate(context)
}

fun AppPreferences.isFocusShieldEffectivelyActive(context: Context): Boolean {
    if (isFocusShieldEnabled(context)) return true
    return isFocusShieldAutoTimerEnabled(context) && isFocusTimerActive(context)
}

fun AppPreferences.getFocusShieldBlockedCount(context: Context): Int {
    return prefs(context).getInt(KEY_FOCUS_SHIELD_BLOCKED_COUNT, 0).coerceAtLeast(0)
}

fun AppPreferences.incrementFocusShieldBlockedCount(context: Context): Int {
    val next = getFocusShieldBlockedCount(context) + 1
    prefs(context).edit().putInt(KEY_FOCUS_SHIELD_BLOCKED_COUNT, next).apply()
    return next
}

fun AppPreferences.getFocusShieldConfigJson(context: Context): String {
    val autoTimer = isFocusShieldAutoTimerEnabled(context)
    // Native-first Focus Shield: the custom Accessibility blocker was removed.
    // accessibilityActive is kept in the JSON for backward compatibility and
    // is always false now; the WebView reads native focus state instead.
    val a11yEnabled = false
    return JSONObject().apply {
        put("enabled", isFocusShieldEnabled(context))
        put("effectiveActive", isFocusShieldEffectivelyActive(context))
        put("blockInstaReels", isBlockInstaReelsEnabled(context))
        put("blockYtShorts", isBlockYtShortsEnabled(context))
        put("blockYtEntertainment", isBlockYtEntertainmentEnabled(context))
        put("hasPin", hasFocusShieldPin(context))
        put("autoDuringFocusTimer", autoTimer)
        put("autoTimer", autoTimer)
        put("focusTimerActive", isFocusTimerActive(context))
        put("accessibilityEnabled", a11yEnabled)
        put("accessibilityActive", a11yEnabled)
        put("blockedCount", getFocusShieldBlockedCount(context))
    }.toString()
}

fun AppPreferences.getWidgetTargetDoneCount(context: Context, todayKey: String): Int {
    val sp = prefs(context)
    val savedDate = sp.getString(KEY_WIDGET_TARGET_DATE, "") ?: ""
    if (savedDate != todayKey) return 0
    return sp.getInt(KEY_WIDGET_TARGET_DONE, 0).coerceIn(0, 3)
}

fun AppPreferences.setWidgetTargetDoneCount(context: Context, todayKey: String, doneCount: Int) {
    prefs(context).edit()
        .putString(KEY_WIDGET_TARGET_DATE, todayKey)
        .putInt(KEY_WIDGET_TARGET_DONE, doneCount.coerceIn(0, 3))
        .apply()
    ExamCountdownWidgetProvider.updateAllWidgets(context)
}

fun AppPreferences.getWidgetSubjectId(context: Context): String =
    prefs(context).getString(KEY_WIDGET_SUBJECT_ID, "")?.trim().orEmpty()

fun AppPreferences.getWidgetExamDate(context: Context): String =
    prefs(context).getString(KEY_WIDGET_EXAM_DATE, "")?.trim().orEmpty()

fun AppPreferences.setWidgetCountdownOverride(context: Context, subjectId: String, examDate: String) {
    prefs(context).edit()
        .putString(KEY_WIDGET_SUBJECT_ID, subjectId.trim().take(24))
        .putString(KEY_WIDGET_EXAM_DATE, examDate.trim().take(48))
        .apply()
}

@Synchronized
fun AppPreferences.getOrCreateDeviceUuid(context: Context): String {
    val sp = prefs(context)
    val existing = sp.getString(KEY_DEVICE_UUID, "").orEmpty().trim()
    if (existing.matches(Regex("^[A-Za-z0-9-]{16,64}$"))) return existing
    val created = java.util.UUID.randomUUID().toString()
    sp.edit().putString(KEY_DEVICE_UUID, created).apply()
    return created
}

fun AppPreferences.getStudentState(context: Context): String {
    return prefs(context).getString(KEY_STUDENT_STATE, "Bihar")?.trim().orEmpty().ifBlank { "Bihar" }
}

fun AppPreferences.setStudentState(context: Context, state: String) {
    val clean = state.trim().take(48).ifBlank { "Bihar" }
    prefs(context).edit().putString(KEY_STUDENT_STATE, clean).apply()
}

fun AppPreferences.getStudentDistrict(context: Context): String {
    return prefs(context).getString(KEY_STUDENT_DISTRICT, "Patna")?.trim().orEmpty().ifBlank { "Patna" }
}

fun AppPreferences.setStudentDistrict(context: Context, district: String) {
    val clean = district.trim().take(48).ifBlank { "Patna" }
    prefs(context).edit().putString(KEY_STUDENT_DISTRICT, clean).apply()
}

fun AppPreferences.getAdminDisplayName(context: Context): String {
    val saved = prefs(context).getString(KEY_ADMIN_DISPLAY_NAME, "").orEmpty().trim().take(48)
    if (saved.isNotBlank() && !saved.equals("Student", ignoreCase = true)) return saved
    val googleName = runCatching {
        GoogleSignInManager.currentUser(context)?.displayName?.trim()?.take(48).orEmpty()
    }.getOrNull().orEmpty()
    if (googleName.isNotBlank() && !googleName.equals("Student", ignoreCase = true)) return googleName
    val studentSaved = prefs(context).getString(KEY_STUDENT_NAME, "").orEmpty().trim().take(48)
    if (studentSaved.isNotBlank() && !studentSaved.equals("Student", ignoreCase = true)) return studentSaved
    return "Admin"
}

fun AppPreferences.setAdminDisplayName(context: Context, name: String) {
    val clean = name.trim().take(48).ifBlank { "Admin" }
    prefs(context).edit().putString(KEY_ADMIN_DISPLAY_NAME, clean).apply()
}

fun AppPreferences.getAdminDesignation(context: Context): String {
    val saved = prefs(context).getString(KEY_ADMIN_DESIGNATION, "").orEmpty().trim().take(64)
    if (saved.isNotBlank()) return saved
    val role = GoogleSignInManager.getResolvedUserRole(context).trim().lowercase()
    return when {
        role == "super_admin" || role == "owner" -> "Super Administrator"
        GoogleSignInManager.isAdmin(context) || role == "admin" -> "Platform Administrator"
        role == "tutor" -> "Lead Subject Tutor"
        role == "mentor" -> "Academic Mentor"
        role == "tester" -> "QA & Release Reviewer"
        else -> "Staff Administrator"
    }
}

fun AppPreferences.setAdminDesignation(context: Context, designation: String) {
    prefs(context).edit().putString(KEY_ADMIN_DESIGNATION, designation.trim().take(64)).apply()
}

fun AppPreferences.getAdminDepartment(context: Context): String {
    val saved = prefs(context).getString(KEY_ADMIN_DEPARTMENT, "").orEmpty().trim()
    return if (saved in ADMIN_DEPARTMENTS) saved else ADMIN_DEPARTMENTS.first()
}

fun AppPreferences.setAdminDepartment(context: Context, department: String) {
    val clean = if (department in ADMIN_DEPARTMENTS) department else ADMIN_DEPARTMENTS.first()
    prefs(context).edit().putString(KEY_ADMIN_DEPARTMENT, clean).apply()
}

fun AppPreferences.getAdminSupportContact(context: Context): String {
    val saved = prefs(context).getString(KEY_ADMIN_SUPPORT_CONTACT, "").orEmpty().trim().take(96)
    if (saved.isNotBlank()) return saved
    return runCatching {
        GoogleSignInManager.currentUser(context)?.email?.trim()?.take(96).orEmpty()
    }.getOrNull().orEmpty()
}

fun AppPreferences.setAdminSupportContact(context: Context, contact: String) {
    prefs(context).edit().putString(KEY_ADMIN_SUPPORT_CONTACT, contact.trim().take(96)).apply()
}

fun AppPreferences.getAdminDefaultHub(context: Context): String {
    val saved = prefs(context).getString(KEY_ADMIN_DEFAULT_HUB, "home").orEmpty().trim().lowercase()
    return if (saved in setOf("home", "users", "content", "system")) saved else "home"
}

fun AppPreferences.setAdminDefaultHub(context: Context, hub: String) {
    val clean = hub.trim().lowercase()
    val norm = if (clean in setOf("home", "users", "content", "system")) clean else "home"
    prefs(context).edit().putString(KEY_ADMIN_DEFAULT_HUB, norm).apply()
}

fun AppPreferences.getPendingLeaderboardQueueJson(context: Context): String {
    return prefs(context).getString(KEY_PENDING_LEADERBOARD_QUEUE, "[]")?.ifBlank { "[]" } ?: "[]"
}

fun AppPreferences.savePendingLeaderboardQueueJson(context: Context, json: String) {
    runCatching {
        val arr = org.json.JSONArray(json)
        prefs(context).edit().putString(KEY_PENDING_LEADERBOARD_QUEUE, arr.toString()).apply()
    }
}

fun AppPreferences.getCachedLeaderboardJson(context: Context): String {
    return prefs(context).getString(KEY_CACHED_LEADERBOARD_JSON, "[]")?.ifBlank { "[]" } ?: "[]"
}

fun AppPreferences.saveCachedLeaderboardJson(context: Context, json: String) {
    runCatching {
        val arr = org.json.JSONArray(json)
        prefs(context).edit().putString(KEY_CACHED_LEADERBOARD_JSON, arr.toString()).apply()
    }
}

fun AppPreferences.getCachedLiveEventJson(context: Context): String {
    return prefs(context).getString(KEY_CACHED_LIVE_EVENT_JSON, "{}")?.ifBlank { "{}" } ?: "{}"
}

fun AppPreferences.saveCachedLiveEventJson(context: Context, json: String) {
    runCatching {
        val obj = JSONObject(json)
        prefs(context).edit().putString(KEY_CACHED_LIVE_EVENT_JSON, obj.toString()).apply()
    }
}

fun AppPreferences.getCachedModularTestsJson(context: Context): String {
    return prefs(context).getString(KEY_CACHED_MODULAR_TESTS_JSON, "[]")?.ifBlank { "[]" } ?: "[]"
}

fun AppPreferences.saveCachedModularTestsJson(context: Context, json: String) {
    runCatching {
        val arr = org.json.JSONArray(json)
        prefs(context).edit().putString(KEY_CACHED_MODULAR_TESTS_JSON, arr.toString()).apply()
    }
}

fun AppPreferences.getCachedBroadcastNoticeJson(context: Context): String {
    return prefs(context).getString(KEY_CACHED_BROADCAST_NOTICE_JSON, "{}")?.ifBlank { "{}" } ?: "{}"
}

fun AppPreferences.saveCachedBroadcastNoticeJson(context: Context, json: String) {
    runCatching {
        val obj = JSONObject(json)
        prefs(context).edit().putString(KEY_CACHED_BROADCAST_NOTICE_JSON, obj.toString()).apply()
    }
}

fun AppPreferences.getOwnerPinHash(context: Context): String {
    return prefs(context).getString(KEY_OWNER_PIN_HASH, "")?.trim().orEmpty()
}

fun AppPreferences.getOwnerPinSalt(context: Context): String {
    return prefs(context).getString(KEY_OWNER_PIN_SALT, "")?.trim().orEmpty()
}

fun AppPreferences.setOwnerPinCredentials(context: Context, salt: String, sha256Hex: String) {
    prefs(context).edit()
        .putString(KEY_OWNER_PIN_SALT, salt)
        .putString(KEY_OWNER_PIN_HASH, sha256Hex)
        .apply()
}

fun AppPreferences.getPendingNativeCrashJson(context: Context): String {
    return prefs(context).getString(KEY_PENDING_NATIVE_CRASH_JSON, "")?.trim().orEmpty()
}

// Synchronous commit() is required here because CrashLog calls this inside
// Thread.setDefaultUncaughtExceptionHandler immediately before process termination.
@SuppressLint("ApplySharedPref")
fun AppPreferences.savePendingNativeCrashJson(context: Context, json: String) {
    prefs(context).edit()
        .putString(KEY_PENDING_NATIVE_CRASH_JSON, json.take(12000))
        .commit()
}

fun AppPreferences.clearPendingNativeCrashJson(context: Context) {
    prefs(context).edit()
        .remove(KEY_PENDING_NATIVE_CRASH_JSON)
        .apply()
}

// ---- Notification controls (Phase 8.4) ----
fun AppPreferences.isNotificationsEnabled(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_NOTIFICATIONS_ENABLED, false)
}

fun AppPreferences.setNotificationsEnabled(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(KEY_NOTIFICATIONS_ENABLED, enabled).apply()
}

fun AppPreferences.getNotificationQuietStart(context: Context): String {
    return prefs(context).getString(KEY_NOTIFICATION_QUIET_START, "")?.trim().orEmpty()
}

fun AppPreferences.setNotificationQuietStart(context: Context, time: String) {
    prefs(context).edit().putString(KEY_NOTIFICATION_QUIET_START, time.trim().take(8)).apply()
}

fun AppPreferences.getNotificationQuietEnd(context: Context): String {
    return prefs(context).getString(KEY_NOTIFICATION_QUIET_END, "")?.trim().orEmpty()
}

fun AppPreferences.setNotificationQuietEnd(context: Context, time: String) {
    prefs(context).edit().putString(KEY_NOTIFICATION_QUIET_END, time.trim().take(8)).apply()
}

// ---- Quiet-hours days (Mon..Sun stored as a 7-char "1/0" string) ----
fun AppPreferences.getNotificationQuietDays(context: Context): Set<Int> {
    val raw = prefs(context).getString(KEY_NOTIFICATION_QUIET_DAYS, "1111111").orEmpty()
    val days = mutableSetOf<Int>()
    for (i in raw.indices.take(7)) {
        if (raw[i] == '1') days.add(dayOfWeekIndex(i)) // index 0=Mon ... 6=Sun -> Calendar.MONDAY..SUNDAY
    }
    return days.takeIf { it.isNotEmpty() } ?: allDays()
}

fun AppPreferences.setNotificationQuietDays(context: Context, days: Set<Int>) {
    val chars = CharArray(7) { '0' }
    days.forEach { d ->
        val idx = when (d) {
            Calendar.MONDAY -> 0; Calendar.TUESDAY -> 1; Calendar.WEDNESDAY -> 2; Calendar.THURSDAY -> 3
            Calendar.FRIDAY -> 4; Calendar.SATURDAY -> 5; Calendar.SUNDAY -> 6; else -> -1
        }
        if (idx in 0..6) chars[idx] = '1'
    }
    prefs(context).edit().putString(KEY_NOTIFICATION_QUIET_DAYS, String(chars)).apply()
}

/**
 * True when "now" falls inside the user's quiet window on a selected quiet day.
 * Handles overnight windows (e.g. 22:00 -> 06:00). Returns false when notifications
 * are disabled or the start/end times are malformed.
 */
fun AppPreferences.isNowInNotificationQuietHours(context: Context): Boolean {
    if (!isNotificationsEnabled(context)) return false
    val start = getNotificationQuietStart(context).ifBlank { "22:00" }
    val end = getNotificationQuietEnd(context).ifBlank { "06:00" }
    val startMinutes = parseHhMm(start) ?: return false
    val endMinutes = parseHhMm(end) ?: return false
    if (startMinutes == endMinutes) return false
    val now = Calendar.getInstance()
    val nowMinutes = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE)
    val today = now.get(Calendar.DAY_OF_WEEK)
    val days = getNotificationQuietDays(context)
    if (!days.contains(today)) return false
    return if (startMinutes < endMinutes) {
        nowMinutes in startMinutes until endMinutes
    } else {
        // Overnight window (e.g. 22:00 -> 06:00)
        nowMinutes >= startMinutes || nowMinutes < endMinutes
    }
}

private fun parseHhMm(value: String): Int? {
    val parts = value.split(":")
    if (parts.size != 2) return null
    val h = parts[0].toIntOrNull() ?: return null
    val m = parts[1].toIntOrNull() ?: return null
    if (h !in 0..23 || m !in 0..59) return null
    return h * 60 + m
}

/** Maps 0=Mon ... 6=Sun index to Calendar day-of-week constants. */
private fun dayOfWeekIndex(index: Int): Int = when (index) {
    0 -> Calendar.MONDAY; 1 -> Calendar.TUESDAY; 2 -> Calendar.WEDNESDAY; 3 -> Calendar.THURSDAY
    4 -> Calendar.FRIDAY; 5 -> Calendar.SATURDAY; 6 -> Calendar.SUNDAY; else -> Calendar.MONDAY
}

private fun allDays(): Set<Int> = setOf(
    Calendar.MONDAY, Calendar.TUESDAY, Calendar.WEDNESDAY, Calendar.THURSDAY,
    Calendar.FRIDAY, Calendar.SATURDAY, Calendar.SUNDAY
)
