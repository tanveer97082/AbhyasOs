package com.bseb.revisionnotes

import android.content.Context
import org.json.JSONObject
import java.util.Locale

fun AppPreferences.getAnalyticsJson(context: Context): String {
    return prefs(context).getString(KEY_ANALYTICS_JSON, "") ?: ""
}

fun AppPreferences.saveAnalyticsJson(context: Context, json: String) {
    prefs(context).edit().putString(KEY_ANALYTICS_JSON, json).apply()
}

fun AppPreferences.getQuickRevisionJson(context: Context): String {
    return prefs(context).getString(KEY_QUICK_REVISION_JSON, "{}") ?: "{}"
}

fun AppPreferences.saveQuickRevisionJson(context: Context, json: String) {
    prefs(context).edit().putString(KEY_QUICK_REVISION_JSON, json).apply()
}

fun AppPreferences.resetTestAnalytics(context: Context) {
    prefs(context).edit()
        .remove(KEY_ANALYTICS_JSON)
        .remove(KEY_QUICK_REVISION_JSON)
        .apply()
}

fun AppPreferences.createBackupJson(context: Context): String = JSONObject().apply {
    put("format", "bseb-notes-backup")
    put("version", 1)
    put("analytics", JSONObject(getAnalyticsJson(context).ifBlank { "{}" }))
    put("quickRevision", JSONObject(getQuickRevisionJson(context).ifBlank { "{}" }))
    put("bookmarks", org.json.JSONArray(getBookmarksJson(context)))
    put("savedQuestions", org.json.JSONArray(getSavedQuestionsJson(context)))
    put("completedChapters", JSONObject(getCompletedChaptersJson(context)))
    put("customFlashcards", org.json.JSONArray(getCustomFlashcardsJson(context)))
    put("preferences", JSONObject().apply {
        put("theme", getThemeMode(context).prefValue)
        put("accentColor", getCustomAccentHex(context))
        put("uiScale", getUiScale(context).toDouble())
        put("enabledSubjects", org.json.JSONArray(getEnabledSubjectsJson(context)))
        put("defaultSubject", getDefaultSubjectId(context))
        put("defaultPrintPreset", getDefaultPrintPreset(context).prefValue)
        put("pdfFooterLabel", getPdfFooterLabel(context))
        put("defaultRuler", isDefaultPhysicalRulerEnabled(context))
        put("defaultOrientation", getDefaultPdfOrientation(context).name.lowercase())
        put("defaultColumns", getDefaultPdfColumns(context))
        put("keepScreenAwake", isKeepScreenAwakeEnabled(context))
        put("defaultPracticeMode", getDefaultPracticeMode(context))
        put("hapticFeedback", isHapticFeedbackEnabled(context))
        put("studyMedium", getStudyMedium(context).prefValue)
        put("activeLanguageSubject", getActiveLanguageSubject(context).prefValue)
        put("subjectiveEvaluator", getSubjectiveEvaluator(context))
        put("floatingAiBubbleEnabled", isFloatingAiBubbleEnabled(context))
        put("ttsSpeechRate", getTtsSpeechRate(context).toDouble())
        put("studentName", getStudentName(context))
        put("useHandwrittenFont", isHandwrittenFontEnabled(context))
        put("pyqFilterMode", getPyqFilterMode(context).prefValue)
    })
}.toString(2)

fun AppPreferences.restoreBackupJson(context: Context, raw: String) {
    val root = JSONObject(raw)
    require(root.optString("format") == "bseb-notes-backup" && root.optInt("version") == 1) {
        "Unsupported backup file"
    }
    val analytics = root.optJSONObject("analytics")
        ?: throw IllegalArgumentException("Backup analytics data is missing.")
    val bookmarks = root.optJSONArray("bookmarks")
        ?: throw IllegalArgumentException("Backup bookmarks are missing.")
    val saved = root.optJSONObject("preferences") ?: JSONObject()
    val defaultPreset = saved.optString("defaultPrintPreset")
        .takeIf { value -> DefaultPrintPreset.entries.any { it.prefValue == value } }
        ?: DefaultPrintPreset.EXAM.prefValue
    val quickRevision = root.optJSONObject("quickRevision")
    val savedQuestions = root.optJSONArray("savedQuestions")
    val completedChapters = root.optJSONObject("completedChapters")
    val customFlashcards = root.optJSONArray("customFlashcards")
    val restoredLang = ActiveLanguageSubject.fromPref(saved.optString("activeLanguageSubject", "hindi"))
    val editor = prefs(context).edit()
        .putString(KEY_ANALYTICS_JSON, analytics.toString())
        .putString(KEY_BOOKMARKS_JSON, bookmarks.toString())
        .apply {
            if (quickRevision != null) putString(KEY_QUICK_REVISION_JSON, quickRevision.toString())
            if (savedQuestions != null) putString(KEY_SAVED_QUESTIONS_JSON, savedQuestions.toString())
            if (completedChapters != null) putString(KEY_COMPLETED_CHAPTERS_JSON, completedChapters.toString())
            if (customFlashcards != null) putString(KEY_CUSTOM_FLASHCARDS_JSON, customFlashcards.toString())
        }
        .putString(KEY_ACTIVE_LANGUAGE_SUBJECT, restoredLang.prefValue)
        .putString(KEY_DEFAULT_SUBJECT, saved.optString("defaultSubject", "biology").takeIf { it in CORE_SUBJECT_IDS } ?: "biology")
        .putString(KEY_DEFAULT_PRINT_PRESET, defaultPreset)
        .putString(KEY_PDF_FOOTER_LABEL, saved.optString("pdfFooterLabel").take(100))
        .putBoolean(KEY_DEFAULT_RULER, saved.optBoolean("defaultRuler", false))
        .putString(KEY_DEFAULT_ORIENTATION, if (saved.optString("defaultOrientation") == "landscape") "landscape" else "portrait")
        .putInt(KEY_DEFAULT_COLUMNS, saved.optInt("defaultColumns", 2).coerceIn(1, 3))
        .putBoolean(KEY_KEEP_SCREEN_AWAKE, saved.optBoolean("keepScreenAwake", false))
        .putString(KEY_DEFAULT_PRACTICE_MODE, if (saved.optString("defaultPracticeMode") == "instant") "instant" else "timed")
        .putBoolean(KEY_HAPTIC_FEEDBACK, saved.optBoolean("hapticFeedback", true))
        .putBoolean(KEY_FLOATING_AI_ENABLED, saved.optBoolean("floatingAiBubbleEnabled", false))
        .putFloat(KEY_TTS_SPEECH_RATE, saved.optDouble("ttsSpeechRate", 1.0).toFloat().coerceIn(0.75f, 1.75f))
        .putString(KEY_STUDENT_NAME, saved.optString("studentName", getStudentName(context)).trim().take(48))
        .putString(KEY_STUDY_MEDIUM, StudyMedium.fromPref(saved.optString("studyMedium", "hi")).prefValue)
        .putBoolean(KEY_USE_HANDWRITTEN_FONT, saved.optBoolean("useHandwrittenFont", false))
        .putString(KEY_PYQ_FILTER_MODE, PyqFilterMode.fromPref(saved.optString("pyqFilterMode", "all")).prefValue)
    val restoredTheme = saved.optString("theme").trim().lowercase()
    if (restoredTheme in setOf("editorial", "light", "abhyas-light", "sepia", "midnight", "amoled", "abhyas-dark", "cyber", "eye-shield", "system", "navy", "forest", "high-contrast")) {
        editor.putString(KEY_THEME_MODE, AppThemeMode.fromPref(restoredTheme).prefValue)
    }
    val restoredAccent = saved.optString("accentColor", "").trim()
    if (restoredAccent.isEmpty() || Regex("^#[0-9A-Fa-f]{6}$").matches(restoredAccent)) {
        editor.putString(KEY_CUSTOM_ACCENT_HEX, restoredAccent)
    }
    if (saved.has("uiScale")) {
        val sc = saved.optDouble("uiScale", 1.0).toFloat()
        val snapped = when {
            sc <= 0.94f -> 0.9f
            sc >= 1.19f -> 1.25f
            sc >= 1.06f -> 1.12f
            else -> 1.0f
        }
        editor.putFloat(KEY_UI_SCALE, snapped)
    }
    val restoredSubjects = saved.optJSONArray("enabledSubjects")
    if (restoredSubjects != null && restoredSubjects.length() > 0) {
        val clean = org.json.JSONArray()
        for (i in 0 until restoredSubjects.length()) {
            val id = restoredSubjects.optString(i)
            if (id in CORE_SUBJECT_IDS) clean.put(id)
        }
        if (clean.length() > 0) {
            editor.putString(KEY_ENABLED_SUBJECTS_JSON, clean.toString())
        }
    }
    editor.apply()
}

fun AppPreferences.getBookmarksJson(context: Context): String {
    return prefs(context).getString(KEY_BOOKMARKS_JSON, "[]") ?: "[]"
}

fun AppPreferences.saveBookmarksJson(context: Context, json: String) {
    try {
        val arr = org.json.JSONArray(json)
        prefs(context).edit().putString(KEY_BOOKMARKS_JSON, arr.toString()).apply()
    } catch (_: Exception) {
        // Ignore malformed JSON array
    }
}

fun AppPreferences.getSavedQuestionsJson(context: Context): String {
    val raw = prefs(context).getString(KEY_SAVED_QUESTIONS_JSON, "[]")
    return if (raw.isNullOrBlank()) "[]" else raw
}

fun AppPreferences.saveSavedQuestionsJson(context: Context, json: String) {
    try {
        val arr = org.json.JSONArray(json)
        prefs(context).edit().putString(KEY_SAVED_QUESTIONS_JSON, arr.toString()).apply()
    } catch (_: Exception) {
        // Ignore malformed JSON array
    }
}

fun AppPreferences.isChapterBookmarked(context: Context, subjectId: String, chapterId: Int): Boolean {
    return try {
        val arr = org.json.JSONArray(getBookmarksJson(context))
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            if (obj.optString("subjectId") == subjectId && obj.optInt("chapterId") == chapterId) {
                return true
            }
        }
        false
    } catch (_: Exception) {
        false
    }
}

fun AppPreferences.toggleChapterBookmark(
    context: Context,
    subjectId: String,
    subjectHindi: String,
    chapterId: Int,
    chapterTitle: String
): Boolean {
    return try {
        val arr = org.json.JSONArray(getBookmarksJson(context))
        val next = org.json.JSONArray()
        var removed = false
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            if (obj.optString("subjectId") == subjectId && obj.optInt("chapterId") == chapterId) {
                removed = true
            } else {
                next.put(obj)
            }
        }
        if (!removed) {
            val item = org.json.JSONObject().apply {
                put("subjectId", subjectId)
                put("subjectHindi", subjectHindi)
                put("chapterId", chapterId)
                put("chapterTitle", chapterTitle)
                put("savedAt", System.currentTimeMillis())
            }
            val prepended = org.json.JSONArray()
            prepended.put(item)
            for (i in 0 until next.length()) prepended.put(next.get(i))
            prefs(context).edit().putString(KEY_BOOKMARKS_JSON, prepended.toString()).apply()
            true
        } else {
            prefs(context).edit().putString(KEY_BOOKMARKS_JSON, next.toString()).apply()
            false
        }
    } catch (_: Exception) {
        false
    }
}

fun AppPreferences.removeChapterBookmark(context: Context, subjectId: String, chapterId: Int) {
    try {
        val arr = org.json.JSONArray(getBookmarksJson(context))
        val next = org.json.JSONArray()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            if (!(obj.optString("subjectId") == subjectId && obj.optInt("chapterId") == chapterId)) {
                next.put(obj)
            }
        }
        prefs(context).edit().putString(KEY_BOOKMARKS_JSON, next.toString()).apply()
    } catch (_: Exception) {
        // Ignore malformed json
    }
}

fun AppPreferences.getCompletedChaptersJson(context: Context): String {
    val raw = prefs(context).getString(KEY_COMPLETED_CHAPTERS_JSON, "{}")
    return if (raw.isNullOrBlank()) "{}" else raw
}

fun AppPreferences.saveCompletedChaptersJson(context: Context, json: String) {
    try {
        val obj = JSONObject(json)
        prefs(context).edit().putString(KEY_COMPLETED_CHAPTERS_JSON, obj.toString()).apply()
    } catch (_: Exception) {
        // Ignore malformed JSON object
    }
}

fun AppPreferences.isChapterCompleted(context: Context, subjectId: String, chapterId: Int): Boolean {
    return try {
        val obj = JSONObject(getCompletedChaptersJson(context))
        val key = "$subjectId:$chapterId"
        obj.has(key) && obj.optLong(key, 0L) > 0L
    } catch (_: Exception) {
        false
    }
}

fun AppPreferences.toggleChapterCompleted(context: Context, subjectId: String, chapterId: Int): Boolean {
    return try {
        val obj = JSONObject(getCompletedChaptersJson(context))
        val key = "$subjectId:$chapterId"
        val nowCompleted = if (obj.has(key)) {
            obj.remove(key)
            false
        } else {
            obj.put(key, System.currentTimeMillis())
            true
        }
        prefs(context).edit().putString(KEY_COMPLETED_CHAPTERS_JSON, obj.toString()).apply()
        nowCompleted
    } catch (_: Exception) {
        false
    }
}

fun AppPreferences.getCompletedChapterCountForSubject(context: Context, subjectId: String, validChapterIds: Set<Int>): Int {
    return try {
        val obj = JSONObject(getCompletedChaptersJson(context))
        var count = 0
        for (chId in validChapterIds) {
            val key = "$subjectId:$chId"
            if (obj.has(key) && obj.optLong(key, 0L) > 0L) count++
        }
        count
    } catch (_: Exception) {
        0
    }
}

fun AppPreferences.getLastKnownRemoteTag(context: Context): String {
    return prefs(context).getString(KEY_LAST_KNOWN_REMOTE_TAG, "") ?: ""
}

fun AppPreferences.setLastKnownRemoteTag(context: Context, tag: String) {
    prefs(context).edit().putString(KEY_LAST_KNOWN_REMOTE_TAG, tag).apply()
}

fun AppPreferences.getExpandedNotesUnits(context: Context, subjectId: String): Set<String>? {
    val key = "notes_expanded_units_${subjectId.trim().lowercase(Locale.US)}"
    if (!prefs(context).contains(key)) return null
    return prefs(context).getStringSet(key, emptySet())?.toSet() ?: emptySet()
}

fun AppPreferences.setExpandedNotesUnits(context: Context, subjectId: String, unitIds: Set<String>) {
    val key = "notes_expanded_units_${subjectId.trim().lowercase(Locale.US)}"
    prefs(context).edit().putStringSet(key, unitIds.toSet()).apply()
}

fun AppPreferences.getFeatureGrantsJson(context: Context, uid: String): String {
    val cleanUid = uid.trim()
    if (cleanUid.isBlank()) return "{}"
    return prefs(context).getString("feature_grants_$cleanUid", "{}") ?: "{}"
}

fun AppPreferences.setFeatureGrantsJson(context: Context, uid: String, json: String) {
    val cleanUid = uid.trim()
    if (cleanUid.isBlank()) return
    prefs(context).edit().putString("feature_grants_$cleanUid", json).apply()
}

private fun AppPreferences.resolveProfileFeatureScopes(context: Context): List<String> {
    val scopes = mutableListOf<String>()
    val cls = getClassLevel(context)
    if (cls in setOf("6", "7", "8", "9", "10", "11", "12")) {
        scopes.add("class_$cls")
    }
    when (getStudentBoard(context).uppercase(Locale.US)) {
        "CBSE", "NCERT" -> scopes.add("board_cbse")
        "ICSE" -> scopes.add("board_icse")
        "STATE BOARD", "STATE" -> scopes.add("board_state")
        else -> scopes.add("board_bseb")
    }
    val trackId = getTargetTrackId(context).lowercase(Locale.US)
    if (trackId in setOf("navodaya_jnvst", "sainik_school", "rms_cet", "nmms_scholarship", "junior_olympiads", "ioqm_imo", "simultala", "amu_entrance", "jmi_entrance", "emrs_selection", "private_school_olympiads")) {
        scopes.add("comp_under10")
    } else if (trackId in setOf("neet_ug", "jee_main_adv", "iiser_iat", "olympiad_pcmb")) {
        scopes.add("comp_senior")
    }
    return scopes
}

fun AppPreferences.isFeatureEnabledCached(context: Context, featureId: String): Boolean {
    if (GoogleSignInManager.isAdmin(context)) return true
    val uid = GoogleSignInManager.currentUser(context)?.uid.orEmpty()
    if (uid.isNotBlank()) {
        val grants = runCatching { JSONObject(getFeatureGrantsJson(context, uid)) }.getOrNull()
        val grantObj = grants?.optJSONObject(featureId)
        if (grantObj != null && grantObj.has("enabled")) {
            return grantObj.optBoolean("enabled", true)
        }
    }
    val cfg = runCatching { JSONObject(getFeatureControlsJson(context)) }.getOrNull() ?: return true
    val scopesObj = cfg.optJSONObject("scopes") ?: return true
    for (scopeId in resolveProfileFeatureScopes(context)) {
        val sObj = scopesObj.optJSONObject(scopeId) ?: continue
        if (sObj.has(featureId) && !sObj.optBoolean(featureId, true)) {
            return false
        }
    }
    return true
}

private val KNOWN_THEME_ID_TO_MODE = mapOf(
    "system" to AppThemeMode.SYSTEM,
    "abhyas-dark" to AppThemeMode.AMOLED_DARK,
    "amoled" to AppThemeMode.AMOLED_DARK,
    "abhyas-light" to AppThemeMode.LIGHT,
    "light" to AppThemeMode.LIGHT,
    "editorial" to AppThemeMode.EDITORIAL,
    "sepia" to AppThemeMode.SEPIA,
    "midnight" to AppThemeMode.MIDNIGHT,
    "cyber" to AppThemeMode.CYBER,
    "eye-shield" to AppThemeMode.EYE_SHIELD,
)

fun AppPreferences.getAllowedThemesCached(context: Context): List<AppThemeMode> {
    if (!isFeatureEnabledCached(context, "theme_picker")) return emptyList()
    if (GoogleSignInManager.isAdmin(context)) return AppThemeMode.values().toList()
    val cfg = runCatching { JSONObject(getFeatureControlsJson(context)) }.getOrNull()
        ?: return AppThemeMode.values().toList()
    val scopesObj = cfg.optJSONObject("scopes")
    var configured = false
    val parsed = mutableListOf<AppThemeMode>()
    if (scopesObj != null) {
        for (scopeId in resolveProfileFeatureScopes(context)) {
            val arr = scopesObj.optJSONObject(scopeId)?.optJSONArray("allowedThemes")
            if (arr != null && arr.length() > 0) {
                configured = true
                for (i in 0 until arr.length()) {
                    val m = KNOWN_THEME_ID_TO_MODE[arr.optString(i).trim().lowercase(Locale.US)]
                    if (m != null && m !in parsed) parsed.add(m)
                }
                if (parsed.isNotEmpty()) break
            }
        }
    }
    if (parsed.isEmpty()) {
        val globalArr = cfg.optJSONArray("allowedThemes")
        if (globalArr != null && globalArr.length() > 0) {
            configured = true
            for (i in 0 until globalArr.length()) {
                val m = KNOWN_THEME_ID_TO_MODE[globalArr.optString(i).trim().lowercase(Locale.US)]
                if (m != null && m !in parsed) parsed.add(m)
            }
        }
    }
    if (!configured) return AppThemeMode.values().toList()
    return if (parsed.isEmpty()) listOf(AppThemeMode.AMOLED_DARK) else parsed
}

