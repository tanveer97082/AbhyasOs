package com.abhyasos.prep

import android.content.Context
import android.content.res.Configuration
import androidx.appcompat.app.AppCompatDelegate
import org.json.JSONObject

enum class AppThemeMode(val prefValue: String) {
    EDITORIAL("editorial"),
    LIGHT("light"),
    SEPIA("sepia"),
    MIDNIGHT("midnight"),
    AMOLED_DARK("amoled"),
    CYBER("cyber"),
    EYE_SHIELD("eye-shield"),
    SYSTEM("system");

    companion object {
        fun fromPref(raw: String?): AppThemeMode {
            val clean = raw?.trim()?.lowercase().orEmpty()
            return when (clean) {
                "abhyas-dark", "amoled", "forest", "dark", "high-contrast" -> AMOLED_DARK
                "cyber" -> CYBER
                "eye-shield", "eye_shield", "eyeshield" -> EYE_SHIELD
                "abhyas-light", "light" -> LIGHT
                "navy", "midnight" -> MIDNIGHT
                "editorial" -> EDITORIAL
                "sepia" -> SEPIA
                "system" -> SYSTEM
                else -> AMOLED_DARK
            }
        }
    }
}

enum class DefaultPrintPreset(val prefValue: String) {
    POCKET("pocket"),
    EXAM("exam"),
    LARGE("large");

    companion object {
        fun fromPref(raw: String?): DefaultPrintPreset {
            return entries.firstOrNull { it.prefValue == raw } ?: EXAM
        }
    }
}

enum class StudyMedium(val prefValue: String) {
    HINDI("hi"),
    ENGLISH("en");

    companion object {
        fun fromPref(raw: String?): StudyMedium {
            return if (raw.equals("en", ignoreCase = true) || raw.equals("english", ignoreCase = true)) {
                ENGLISH
            } else {
                HINDI
            }
        }
    }
}

enum class PyqFilterMode(val prefValue: String) {
    ALL("all"),
    REPEATED_VVI("repeated_vvi"),
    UNIQUE_ONLY("unique_only");

    companion object {
        fun fromPref(raw: String?): PyqFilterMode {
            return when {
                raw.equals("repeated_vvi", ignoreCase = true) -> REPEATED_VVI
                raw.equals("unique_only", ignoreCase = true) -> UNIQUE_ONLY
                else -> ALL
            }
        }
    }
}

enum class ActiveLanguageSubject(val prefValue: String) {
    HINDI("hindi"),
    URDU("urdu");

    companion object {
        fun fromPref(raw: String?): ActiveLanguageSubject {
            return if (raw.equals("urdu", ignoreCase = true)) URDU else HINDI
        }
    }
}

/**
 * Centralized SharedPreferences manager for BSEB Notes Studio theme, study medium,
 * print defaults, OTA state, and offline analytics persistence. Exported A4 PDFs remain
 * strictly Pure White (#FFFFFF) regardless of the selected app UI theme.
 */
object AppPreferences {

    const val PREFS_NAME = "bseb_notes_studio_prefs"
    internal const val KEY_THEME_MODE = "app_theme_mode"
    internal const val KEY_DEFAULT_SUBJECT = "default_subject_id"
    internal const val KEY_DEFAULT_PRINT_PRESET = "default_print_preset"
    internal const val KEY_ANALYTICS_JSON = "exam_analytics_v2"
    internal const val KEY_QUICK_REVISION_JSON = "quick_revision_v1"
    internal const val KEY_BOOKMARKS_JSON = "bookmarked_chapters_v1"
    internal const val KEY_SAVED_QUESTIONS_JSON = "saved_questions_v1"
    internal const val KEY_COMPLETED_CHAPTERS_JSON = "completed_chapters_v1"
    internal const val KEY_LAST_KNOWN_REMOTE_TAG = "last_known_remote_tag"
    internal const val KEY_DISMISSED_APK_TAG = "dismissed_apk_tag"
    internal const val KEY_LAST_APK_AUTO_CHECK_MS = "last_apk_auto_check_ms"
    internal const val KEY_READY_APK_PATH = "ready_apk_file_path"
    internal const val KEY_READY_APK_TAG = "ready_apk_tag"
    internal const val KEY_OTA_BUNDLE_VERSION = "ota_bundle_version"
    internal const val KEY_OTA_LAST_SYNCED_MS = "ota_last_synced_ms"
    internal const val KEY_UPDATE_ROUTER_JSON = "ota_update_router_json_v1"
    internal const val KEY_SAVED_APK_VERSION_CODE = "saved_apk_version_code"
    internal const val KEY_STUDY_MEDIUM = "study_medium"
    internal const val KEY_ACTIVE_LANGUAGE_SUBJECT = "active_language_subject"
    internal const val KEY_PRINT_SETTINGS_JSON = "print_settings_v1"
    internal const val KEY_USE_HANDWRITTEN_FONT = "use_handwritten_font"
    internal const val KEY_PYQ_FILTER_MODE = "pyq_filter_mode"
    internal const val KEY_PDF_FOOTER_LABEL = "pdf_footer_label"
    internal const val KEY_DEFAULT_RULER = "default_physical_ruler"
    internal const val KEY_DEFAULT_ORIENTATION = "default_pdf_orientation"
    internal const val KEY_DEFAULT_COLUMNS = "default_pdf_columns"
    internal const val KEY_KEEP_SCREEN_AWAKE = "keep_screen_awake"
    internal const val KEY_DEFAULT_PRACTICE_MODE = "default_practice_mode"
    internal const val KEY_HAPTIC_FEEDBACK = "haptic_feedback"
    internal const val KEY_CUSTOM_ACCENT_HEX = "custom_accent_hex"
    internal const val KEY_UI_SCALE = "ui_scale_factor"
    internal const val KEY_APP_LANGUAGE = "app_language_code"
    internal const val KEY_ENABLED_SUBJECTS_JSON = "enabled_subjects_v1"
    internal const val KEY_SUBJECTIVE_EVALUATOR = "subjective_evaluator_mode"
    internal const val KEY_FLOATING_AI_ENABLED = "floating_ai_bubble_enabled"
    internal const val KEY_FLOATING_AI_LAST_X = "floating_ai_bubble_last_x"
    internal const val KEY_FLOATING_AI_LAST_Y = "floating_ai_bubble_last_y"
    internal const val KEY_TTS_SPEECH_RATE = "tts_speech_rate"
    internal const val KEY_CUSTOM_FLASHCARDS_JSON = "custom_snap_flashcards_v1"
    internal const val KEY_STUDENT_NAME = "student_profile_name"
    internal const val KEY_STUDENT_AVATAR = "student_profile_avatar"
    internal const val KEY_TARGET_BOARD_SCORE = "student_target_board_score"
    internal const val KEY_DAILY_TARGET_GOAL = "daily_target_goal_q"
    internal const val KEY_ONBOARDING_DONE = "bseb_onboarding_done"
    internal const val KEY_AI_MODEL_TIER = "offline_ai_model_tier"
    internal const val KEY_FOCUS_SHIELD_ENABLED = "focus_shield_enabled"
    internal const val KEY_BLOCK_INSTA_REELS = "focus_shield_block_insta_reels"
    internal const val KEY_BLOCK_YT_SHORTS = "focus_shield_block_yt_shorts"
    internal const val KEY_BLOCK_YT_ENTERTAINMENT = "focus_shield_block_yt_entertainment"
    internal const val KEY_FOCUS_SHIELD_PIN_HASH = "focus_shield_pin_sha256"
    internal const val KEY_FOCUS_SHIELD_PIN_SALT = "focus_shield_pin_salt"
    internal const val KEY_FOCUS_SHIELD_AUTO_TIMER = "focus_shield_auto_timer"
    internal const val KEY_FOCUS_TIMER_ACTIVE = "focus_timer_running_now"
    internal const val KEY_FOCUS_SHIELD_BLOCKED_COUNT = "focus_shield_blocked_count"
    internal const val KEY_WIDGET_TARGET_DATE = "widget_target_date_key"
    internal const val KEY_WIDGET_TARGET_DONE = "widget_target_done_count"
    internal const val KEY_WIDGET_SUBJECT_ID = "widget_countdown_subject_id"
    internal const val KEY_WIDGET_EXAM_DATE = "widget_countdown_exam_date"
    internal const val KEY_NOTIFICATIONS_ENABLED = "notifications_enabled"
    internal const val KEY_NOTIFICATION_QUIET_START = "notifications_quiet_start"
    internal const val KEY_NOTIFICATION_QUIET_END = "notifications_quiet_end"
    internal const val KEY_NOTIFICATION_QUIET_DAYS = "notifications_quiet_days"
    internal const val KEY_DEVICE_UUID = "zero_login_device_uuid"
    internal const val KEY_STUDENT_STATE = "student_profile_state_v1"
    internal const val KEY_STUDENT_DISTRICT = "student_bihar_district"
    internal const val KEY_GOAL_CATEGORY = "student_profile_goal_category"
    internal const val KEY_STUDENT_BOARD = "student_profile_board"
    internal const val KEY_CLASS_LEVEL = "student_profile_class_level"
    internal const val KEY_STREAM = "student_profile_stream"
    internal const val KEY_TARGET_TRACK_ID = "student_profile_target_track_id"
    internal const val KEY_ADMIN_DISPLAY_NAME = "admin_profile_display_name_v1"
    internal const val KEY_ADMIN_DESIGNATION = "admin_profile_designation_v1"
    internal const val KEY_ADMIN_DEPARTMENT = "admin_profile_department_v1"
    internal const val KEY_ADMIN_SUPPORT_CONTACT = "admin_profile_support_contact_v1"
    internal const val KEY_ADMIN_DEFAULT_HUB = "admin_profile_default_hub_v1"
    internal const val KEY_FEATURE_CONTROLS_JSON = "app_feature_controls_json_v1"
    internal const val KEY_PENDING_LEADERBOARD_QUEUE = "pending_leaderboard_queue_v1"
    internal const val KEY_CACHED_LEADERBOARD_JSON = "cached_leaderboard_v1"
    internal const val KEY_CACHED_LIVE_EVENT_JSON = "cached_live_event_v1"
    internal const val KEY_CACHED_MODULAR_TESTS_JSON = "cached_modular_tests_v1"
    internal const val KEY_CACHED_BROADCAST_NOTICE_JSON = "cached_broadcast_notice_v1"
    internal const val KEY_OWNER_PIN_HASH = "master_owner_pin_sha256"
    internal const val KEY_OWNER_PIN_SALT = "master_owner_pin_salt"
    internal const val KEY_PENDING_NATIVE_CRASH_JSON = "pending_native_crash_report_v1"
    internal const val KEY_GOOGLE_UID = "google_auth_uid_v1"
    internal const val KEY_GOOGLE_EMAIL = "google_auth_email_v1"
    internal const val KEY_GOOGLE_DISPLAY_NAME = "google_auth_display_name_v1"
    internal const val KEY_GOOGLE_PHOTO_URL = "google_auth_photo_url_v1"
    internal const val KEY_GOOGLE_ID_TOKEN = "google_auth_id_token_v1"
    internal const val KEY_GOOGLE_REFRESH_TOKEN = "google_auth_refresh_token_v1"
    internal const val KEY_GOOGLE_EXPIRY_MS = "google_auth_expiry_ms_v1"
    private const val KEY_RECENT_LOGIN_EMAIL = "recent_login_email_v1"
    private const val KEY_RECENT_LOGIN_NAME = "recent_login_name_v1"
    private const val KEY_RECENT_LOGIN_PROVIDER = "recent_login_provider_v1"
    private const val KEY_POLICY_CONSENT_ACCEPTED = "policy_consent_accepted_v1"
    private const val KEY_PORTAL_GUEST_MODE = "portal_guest_mode_v1"
    internal const val KEY_OPENCODE_ENABLED = "opencode_enabled_v1"
    internal const val KEY_OPENCODE_PROVIDER = "opencode_provider_v1"
    internal const val KEY_OPENCODE_BASE_URL = "opencode_base_url_v1"
    internal const val KEY_OPENCODE_MODEL = "opencode_model_v1"
    internal const val KEY_OPENCODE_PREFER_ONLINE = "opencode_prefer_online_v1"
    internal const val KEY_OFFLINE_CLASS_SYNC_META = "offline_class_sync_meta_v1"
    internal const val KEY_XP_HUB_FULLSCREEN = "xp_hub_fullscreen_v1"

    val INDIAN_STATES: List<String> = listOf(
        "Bihar", "Jharkhand", "Uttar Pradesh", "Delhi", "West Bengal",
        "Madhya Pradesh", "Rajasthan", "Maharashtra", "Odisha", "Other"
    )
    val ADMIN_DEPARTMENTS: List<String> = listOf(
        "Platform Operations",
        "Content & Question Bank",
        "Moderation & Support",
        "Engineering & Releases"
    )
    val BIHAR_DISTRICTS: List<String> = listOf(
        "Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga", "Purnia", "Begusarai",
        "Saran (Chhapra)", "Nalanda", "Rohtas", "Vaishali", "Samastipur", "Katihar",
        "East Champaran", "West Champaran", "Siwan", "Gopalganj", "Madhubani", "Saharsa",
        "Munger", "Bhojpur (Ara)", "Buxar", "Aurangabad", "Nawada", "Jamui", "Jehanabad",
        "Kaimur (Bhabua)", "Kishanganj", "Araria", "Supaul", "Madhepura", "Sitamarhi",
        "Sheohar", "Lakhisarai", "Sheikhpura", "Banka", "Khagaria", "Arwal"
    )
    internal val CORE_SUBJECT_IDS = setOf(
        "biology", "physics", "chemistry", "mathematics", "hindi", "english", "urdu",
        "biology6", "physics6", "chemistry6", "mathematics6", "hindi6", "english6", "urdu6", "socialscience6", "sanskrit6",
        "biology7", "physics7", "chemistry7", "mathematics7", "hindi7", "english7", "urdu7", "socialscience7", "sanskrit7",
        "biology8", "physics8", "chemistry8", "mathematics8", "hindi8", "english8", "urdu8", "socialscience8", "sanskrit8",
        "biology9", "physics9", "chemistry9", "mathematics9", "hindi9", "english9", "urdu9", "socialscience9", "sanskrit9",
        "biology10", "physics10", "chemistry10", "mathematics10", "hindi10", "english10", "urdu10", "socialscience10", "sanskrit10",
        "biology11", "physics11", "chemistry11", "mathematics11", "hindi11", "english11", "urdu11",
        "biologycb11", "physicscb11", "chemistrycb11", "mathematicscb11", "englishcb11", "hindicb11", "urducb11",
        "biologybseb11", "physicsbseb11", "chemistrybseb11", "mathematicsbseb11", "englishbseb11", "hindibseb11", "urdubseb11",
        "physicscb12", "chemistrycb12", "mathematicscb12", "biologycb12", "hindicb12", "englishcb12", "urducb12",
        "history11", "politicalscience11", "economics11", "history12", "politicalscience12", "economics12"
    )
    private val MEDIUM_SWITCHABLE_SUBJECTS = setOf(
        "biology", "physics", "chemistry", "mathematics",
        "biology6", "physics6", "chemistry6", "mathematics6", "socialscience6",
        "biology7", "physics7", "chemistry7", "mathematics7", "socialscience7",
        "biology8", "physics8", "chemistry8", "mathematics8", "socialscience8",
        "biology9", "physics9", "chemistry9", "mathematics9", "socialscience9",
        "biology10", "physics10", "chemistry10", "mathematics10", "socialscience10",
        "biology11", "physics11", "chemistry11", "mathematics11",
        "biologycb11", "physicscb11", "chemistrycb11", "mathematicscb11",
        "biologybseb11", "physicsbseb11", "chemistrybseb11", "mathematicsbseb11",
        "physicscb12", "chemistrycb12", "mathematicscb12", "biologycb12",
        "history11", "politicalscience11", "economics11", "history12", "politicalscience12", "economics12"
    )

    internal fun classSuffixOf(subjectId: String): String = when {
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("bseb11") -> "bseb11"
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("cb11") -> "cb11"
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("cb12") -> "cb12"
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("10") -> "10"
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("11") -> "11"
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("12") -> "12"
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("9") -> "9"
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("8") -> "8"
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("7") -> "7"
        subjectId in CORE_SUBJECT_IDS && subjectId.endsWith("6") -> "6"
        else -> ""
    }

    internal fun baseSubjectIdOf(subjectId: String): String {
        val m = Regex("^(physics|chemistry|mathematics|biology|english|hindi|urdu|socialscience|sanskrit|history|politicalscience|economics)(10|[6-9]|(cb|bseb)?1[12])$").matchEntire(subjectId)
        return m?.groupValues?.get(1) ?: subjectId
    }

    internal fun migratedEnabledSubjectId(subjectId: String): String {
        val legacy = Regex("^(physics|chemistry|mathematics|biology|english|hindi|urdu)11$").matchEntire(subjectId)
        return if (legacy != null) legacy.groupValues[1] + "cb11" else subjectId
    }

    internal fun migrateEnabledSubjectIds(subjectIds: Iterable<String>): Set<String> {
        val migrated = LinkedHashSet<String>()
        for (rawId in subjectIds) {
            val id = migratedEnabledSubjectId(rawId.trim())
            if (id in CORE_SUBJECT_IDS) {
                migrated.add(id)
            }
        }
        return migrated
    }

    internal fun prefs(context: Context) =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun supportsMediumToggle(subjectId: String): Boolean = subjectId in MEDIUM_SWITCHABLE_SUBJECTS

    fun getStudyMedium(context: Context): StudyMedium =
        StudyMedium.fromPref(prefs(context).getString(KEY_STUDY_MEDIUM, StudyMedium.ENGLISH.prefValue))

    fun setStudyMedium(context: Context, medium: StudyMedium) {
        prefs(context).edit().putString(KEY_STUDY_MEDIUM, medium.prefValue).apply()
    }

    fun isXpHubFullscreen(context: Context): Boolean =
        prefs(context).getBoolean(KEY_XP_HUB_FULLSCREEN, false)

    fun setXpHubFullscreen(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_XP_HUB_FULLSCREEN, enabled).apply()
    }

    fun getActiveLanguageSubject(context: Context): ActiveLanguageSubject =
        ActiveLanguageSubject.fromPref(
            prefs(context).getString(KEY_ACTIVE_LANGUAGE_SUBJECT, ActiveLanguageSubject.HINDI.prefValue)
        )

    fun setActiveLanguageSubject(context: Context, lang: ActiveLanguageSubject) {
        val currentEnabled = getEnabledSubjects(context).toMutableSet()
        val disabledId = if (lang == ActiveLanguageSubject.URDU) "hindi" else "urdu"
        val classSuffix = currentEnabled.firstNotNullOfOrNull { id ->
            classSuffixOf(id).takeIf { it.isNotEmpty() }
        } ?: ""
        currentEnabled.remove(disabledId)
        currentEnabled.remove(disabledId + "6")
        currentEnabled.remove(disabledId + "7")
        currentEnabled.remove(disabledId + "8")
        currentEnabled.remove(disabledId + "9")
        currentEnabled.remove(disabledId + "10")
        currentEnabled.remove(disabledId + "11")
        currentEnabled.remove(disabledId + "cb11")
        currentEnabled.remove(disabledId + "bseb11")
        currentEnabled.add(lang.prefValue + classSuffix)
        val arr = org.json.JSONArray()
        currentEnabled.forEach { arr.put(it) }
        val editor = prefs(context).edit()
            .putString(KEY_ACTIVE_LANGUAGE_SUBJECT, lang.prefValue)
            .putString(KEY_ENABLED_SUBJECTS_JSON, arr.toString())
        val currentDefault = prefs(context).getString(KEY_DEFAULT_SUBJECT, "biology") ?: "biology"
        if (baseSubjectIdOf(currentDefault) == disabledId) {
            editor.putString(KEY_DEFAULT_SUBJECT, lang.prefValue + classSuffixOf(currentDefault))
        }
        editor.apply()
    }

    fun getEnabledSubjects(context: Context): Set<String> {
        val raw = prefs(context).getString(KEY_ENABLED_SUBJECTS_JSON, "").orEmpty()
        if (raw.isNotBlank()) {
            try {
                val arr = org.json.JSONArray(raw)
                val set = LinkedHashSet<String>()
                for (i in 0 until arr.length()) {
                    val id = migratedEnabledSubjectId(arr.optString(i))
                    if (id in CORE_SUBJECT_IDS) set.add(id)
                }
                if (set.isNotEmpty()) return set
            } catch (_: Exception) {
                // Fall back to default set below
            }
        }
        val activeLang = getActiveLanguageSubject(context).prefValue
        return linkedSetOf("biology", "physics", "chemistry", "mathematics", "english", activeLang)
    }

    fun getEnabledSubjectsJson(context: Context): String {
        val arr = org.json.JSONArray()
        getEnabledSubjects(context).forEach { arr.put(it) }
        return arr.toString()
    }

    fun setEnabledSubjects(context: Context, subjects: Set<String>) {
        val clean = subjects.filter { it in CORE_SUBJECT_IDS }.toMutableSet()
        if (clean.isEmpty()) clean.add("biology")
        val arr = org.json.JSONArray()
        clean.forEach { arr.put(it) }
        val editor = prefs(context).edit().putString(KEY_ENABLED_SUBJECTS_JSON, arr.toString())
        val hasUrdu = clean.any { baseSubjectIdOf(it) == "urdu" }
        val hasHindi = clean.any { baseSubjectIdOf(it) == "hindi" }
        if (hasUrdu && !hasHindi) {
            editor.putString(KEY_ACTIVE_LANGUAGE_SUBJECT, ActiveLanguageSubject.URDU.prefValue)
        } else if (hasHindi && !hasUrdu) {
            editor.putString(KEY_ACTIVE_LANGUAGE_SUBJECT, ActiveLanguageSubject.HINDI.prefValue)
        }
        val currentDefault = prefs(context).getString(KEY_DEFAULT_SUBJECT, "biology") ?: "biology"
        if (currentDefault !in clean) {
            editor.putString(KEY_DEFAULT_SUBJECT, clean.first())
        }
        editor.apply()
    }

    fun isSubjectEnabled(context: Context, subjectId: String): Boolean {
        return subjectId in getEnabledSubjects(context)
    }

    fun getCustomAccentHex(context: Context): String {
        val raw = prefs(context).getString(KEY_CUSTOM_ACCENT_HEX, "").orEmpty().trim()
        return if (Regex("^#[0-9A-Fa-f]{6}$").matches(raw)) raw else ""
    }

    fun setCustomAccentHex(context: Context, hex: String) {
        val trimmed = hex.trim()
        val clean = if (Regex("^#[0-9A-Fa-f]{6}$").matches(trimmed)) trimmed else ""
        prefs(context).edit().putString(KEY_CUSTOM_ACCENT_HEX, clean).apply()
    }

    /** App UI language: "en" | "hi" | "ur". Defaults to "en". */
    fun getAppLanguage(context: Context): String {
        val lang = prefs(context).getString(KEY_APP_LANGUAGE, "en").orEmpty().trim()
        return when (lang) {
            "hi", "ur" -> lang
            else -> "en"
        }
    }

    fun setAppLanguage(context: Context, language: String) {
        val clean = when (language) {
            "hi", "ur" -> language
            else -> "en"
        }
        prefs(context).edit().putString(KEY_APP_LANGUAGE, clean).apply()
    }

    fun getUiScale(context: Context): Float {
        val v = prefs(context).getFloat(KEY_UI_SCALE, 1.0f)
        return when {
            v <= 0.94f -> 0.9f
            v >= 1.19f -> 1.25f
            v >= 1.06f -> 1.12f
            else -> 1.0f
        }
    }

    fun setUiScale(context: Context, scale: Float) {
        val snapped = when {
            scale <= 0.94f -> 0.9f
            scale >= 1.19f -> 1.25f
            scale >= 1.06f -> 1.12f
            else -> 1.0f
        }
        prefs(context).edit().putFloat(KEY_UI_SCALE, snapped).apply()
    }

    fun isHandwrittenFontEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_USE_HANDWRITTEN_FONT, false)

    fun setHandwrittenFontEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_USE_HANDWRITTEN_FONT, enabled).apply()
    }

    fun getPyqFilterMode(context: Context): PyqFilterMode =
        PyqFilterMode.fromPref(prefs(context).getString(KEY_PYQ_FILTER_MODE, PyqFilterMode.ALL.prefValue))

    fun setPyqFilterMode(context: Context, mode: PyqFilterMode) {
        prefs(context).edit().putString(KEY_PYQ_FILTER_MODE, mode.prefValue).apply()
    }

    fun savePrintState(context: Context, state: PrintOptimizerState) {
        val obj = JSONObject().apply {
            put("fontSizePx", state.fontSizePx.toDouble())
            put("lineHeight", state.lineHeight.toDouble())
            put("marginMm", state.marginMm)
            put("columnCount", state.columnCount)
            put("orientation", if (state.orientation == PageOrientation.LANDSCAPE) "landscape" else "portrait")
            put("inkMode", when (state.inkMode) {
                InkMode.ECO_COLOR -> "eco"
                InkMode.PURE_BW -> "bw"
                InkMode.FULL_COLOR -> "full"
            })
            put("hideAnswers", state.hideAnswers)
            put("includeTheory", state.includeTheory)
            put("includeTables", state.includeTables)
            put("includeDiagrams", state.includeDiagrams)
            put("includeVvi", state.includeVvi)
            put("includeObjectivePyqs", state.includeObjectivePyqs)
            put("includeShortPyqs", state.includeShortPyqs)
            put("includeLongPyqs", state.includeLongPyqs)
            put("includeExpected2027", state.includeExpected2027)
            put("includePageHeader", state.includePageHeader)
            put("useHandwrittenFont", state.useHandwrittenFont)
            put("pyqFilterMode", state.pyqFilterMode.prefValue)
        }
        prefs(context).edit()
            .putString(KEY_PRINT_SETTINGS_JSON, obj.toString())
            .putBoolean(KEY_USE_HANDWRITTEN_FONT, state.useHandwrittenFont)
            .putString(KEY_PYQ_FILTER_MODE, state.pyqFilterMode.prefValue)
            .apply()
    }

    fun getPrintSettingsJson(context: Context): String {
        val raw = prefs(context).getString(KEY_PRINT_SETTINGS_JSON, "")
        if (!raw.isNullOrBlank()) return raw
        val state = buildInitialPrintState(context)
        return JSONObject().apply {
            put("fontSizePx", state.fontSizePx.toDouble())
            put("lineHeight", state.lineHeight.toDouble())
            put("marginMm", state.marginMm)
            put("columnCount", state.columnCount)
            put("orientation", if (state.orientation == PageOrientation.LANDSCAPE) "landscape" else "portrait")
            put("inkMode", when (state.inkMode) {
                InkMode.ECO_COLOR -> "eco"
                InkMode.PURE_BW -> "bw"
                InkMode.FULL_COLOR -> "full"
            })
            put("hideAnswers", state.hideAnswers)
            put("includeTheory", state.includeTheory)
            put("includeTables", state.includeTables)
            put("includeDiagrams", state.includeDiagrams)
            put("includeVvi", state.includeVvi)
            put("includeObjectivePyqs", state.includeObjectivePyqs)
            put("includeShortPyqs", state.includeShortPyqs)
            put("includeLongPyqs", state.includeLongPyqs)
            put("includeExpected2027", state.includeExpected2027)
            put("includePageHeader", state.includePageHeader)
            put("useHandwrittenFont", state.useHandwrittenFont)
            put("pyqFilterMode", state.pyqFilterMode.prefValue)
        }.toString()
    }

    fun savePrintSettingsJson(context: Context, json: String): PrintOptimizerState {
        val base = buildInitialPrintState(context)
        return try {
            val obj = JSONObject(json)
            val updated = applyPrintSettingsJson(base, obj)
            savePrintState(context, updated)
            updated
        } catch (_: Exception) {
            base
        }
    }

    private fun applyPrintSettingsJson(base: PrintOptimizerState, obj: JSONObject): PrintOptimizerState {
        val fontSize = obj.optDouble("fontSizePx", base.fontSizePx.toDouble()).toFloat().coerceIn(8.5f, 14.5f)
        val lineHeight = obj.optDouble("lineHeight", base.lineHeight.toDouble()).toFloat().coerceIn(1.15f, 1.8f)
        val marginMm = obj.optInt("marginMm", base.marginMm).coerceIn(4, 16)
        val columnCount = obj.optInt("columnCount", base.columnCount).coerceIn(1, 3)
        val orientation = if (obj.optString("orientation") == "landscape") PageOrientation.LANDSCAPE else PageOrientation.PORTRAIT
        val inkMode = when (obj.optString("inkMode")) {
            "eco" -> InkMode.ECO_COLOR
            "bw" -> InkMode.PURE_BW
            "full" -> InkMode.FULL_COLOR
            else -> base.inkMode
        }
        val pyqFilter = PyqFilterMode.fromPref(obj.optString("pyqFilterMode", base.pyqFilterMode.prefValue))
        return base.copy(
            fontSizePx = fontSize,
            lineHeight = lineHeight,
            marginMm = marginMm,
            columnCount = columnCount,
            orientation = orientation,
            inkMode = inkMode,
            hideAnswers = obj.optBoolean("hideAnswers", base.hideAnswers),
            includeTheory = obj.optBoolean("includeTheory", base.includeTheory),
            includeTables = obj.optBoolean("includeTables", base.includeTables),
            includeDiagrams = obj.optBoolean("includeDiagrams", base.includeDiagrams),
            includeVvi = obj.optBoolean("includeVvi", base.includeVvi),
            includeObjectivePyqs = obj.optBoolean("includeObjectivePyqs", base.includeObjectivePyqs),
            includeShortPyqs = obj.optBoolean("includeShortPyqs", base.includeShortPyqs),
            includeLongPyqs = obj.optBoolean("includeLongPyqs", base.includeLongPyqs),
            includeExpected2027 = obj.optBoolean("includeExpected2027", base.includeExpected2027),
            includePageHeader = obj.optBoolean("includePageHeader", base.includePageHeader),
            useHandwrittenFont = obj.optBoolean("useHandwrittenFont", base.useHandwrittenFont),
            pyqFilterMode = pyqFilter
        )
    }

    fun getOtaBundleVersion(context: Context): String =
        prefs(context).getString(KEY_OTA_BUNDLE_VERSION, "").orEmpty()

    fun setOtaBundleVersion(context: Context, version: String) {
        prefs(context).edit().putString(KEY_OTA_BUNDLE_VERSION, version.trim()).apply()
    }

    fun getOtaLastSyncedMs(context: Context): Long =
        prefs(context).getLong(KEY_OTA_LAST_SYNCED_MS, 0L)

    fun setOtaLastSyncedMs(context: Context, timestampMs: Long) {
        prefs(context).edit().putLong(KEY_OTA_LAST_SYNCED_MS, timestampMs).apply()
    }

    fun getUpdateRouterJson(context: Context): String =
        prefs(context).getString(KEY_UPDATE_ROUTER_JSON, "").orEmpty()

    fun setUpdateRouterJson(context: Context, json: String) {
        prefs(context).edit().putString(KEY_UPDATE_ROUTER_JSON, json.trim()).apply()
    }

    fun getSavedApkVersionCode(context: Context): Int =
        prefs(context).getInt(KEY_SAVED_APK_VERSION_CODE, 0)

    fun setSavedApkVersionCode(context: Context, versionCode: Int) {
        prefs(context).edit().putInt(KEY_SAVED_APK_VERSION_CODE, versionCode).apply()
    }

    fun getDismissedApkTag(context: Context): String =
        prefs(context).getString(KEY_DISMISSED_APK_TAG, "").orEmpty()

    fun setDismissedApkTag(context: Context, tag: String) {
        prefs(context).edit().putString(KEY_DISMISSED_APK_TAG, tag.trim()).apply()
    }

    fun getLastApkAutoCheckMs(context: Context): Long =
        prefs(context).getLong(KEY_LAST_APK_AUTO_CHECK_MS, 0L)

    fun setLastApkAutoCheckMs(context: Context, timestampMs: Long) {
        prefs(context).edit().putLong(KEY_LAST_APK_AUTO_CHECK_MS, timestampMs).apply()
    }

    fun getReadyApkPath(context: Context): String =
        prefs(context).getString(KEY_READY_APK_PATH, "").orEmpty()

    fun getReadyApkTag(context: Context): String =
        prefs(context).getString(KEY_READY_APK_TAG, "").orEmpty()

    fun setReadyApkInfo(context: Context, filePath: String, tag: String) {
        prefs(context).edit()
            .putString(KEY_READY_APK_PATH, filePath.trim())
            .putString(KEY_READY_APK_TAG, tag.trim())
            .apply()
    }

    fun clearReadyApkInfo(context: Context) {
        prefs(context).edit()
            .remove(KEY_READY_APK_PATH)
            .remove(KEY_READY_APK_TAG)
            .apply()
    }

    fun getThemeMode(context: Context): AppThemeMode {
        return AppThemeMode.fromPref(prefs(context).getString(KEY_THEME_MODE, "abhyas-dark"))
    }

    fun setThemeMode(context: Context, mode: AppThemeMode) {
        prefs(context).edit().putString(KEY_THEME_MODE, mode.prefValue).apply()
        applyNightMode(mode)
    }

    fun applyNightMode(mode: AppThemeMode) {
        val delegateMode = when (mode) {
            AppThemeMode.MIDNIGHT, AppThemeMode.AMOLED_DARK, AppThemeMode.CYBER, AppThemeMode.EYE_SHIELD -> AppCompatDelegate.MODE_NIGHT_YES
            AppThemeMode.EDITORIAL, AppThemeMode.LIGHT, AppThemeMode.SEPIA -> AppCompatDelegate.MODE_NIGHT_NO
            AppThemeMode.SYSTEM -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
        }
        if (AppCompatDelegate.getDefaultNightMode() != delegateMode) {
            AppCompatDelegate.setDefaultNightMode(delegateMode)
        }
    }

    fun getResolvedThemeKey(context: Context): String {
        return when (val m = getThemeMode(context)) {
            AppThemeMode.SYSTEM -> {
                val nightFlags = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
                if (nightFlags == Configuration.UI_MODE_NIGHT_YES) "abhyas-dark" else "abhyas-light"
            }
            AppThemeMode.AMOLED_DARK -> "abhyas-dark"
            AppThemeMode.CYBER -> "cyber"
            AppThemeMode.EYE_SHIELD -> "eye-shield"
            AppThemeMode.LIGHT -> "abhyas-light"
            else -> m.prefValue
        }
    }

    fun isDarkThemeActive(context: Context): Boolean {
        return when (getThemeMode(context)) {
            AppThemeMode.MIDNIGHT, AppThemeMode.AMOLED_DARK, AppThemeMode.CYBER, AppThemeMode.EYE_SHIELD -> true
            AppThemeMode.EDITORIAL, AppThemeMode.LIGHT, AppThemeMode.SEPIA -> false
            AppThemeMode.SYSTEM -> {
                val nightFlags = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
                nightFlags == Configuration.UI_MODE_NIGHT_YES
            }
        }
    }

    /**
     * Quick one-tap cycle across AbhyasOS themes:
     * AbhyasOS Dark -> AbhyasOS Light -> Editorial Paper -> Warm Sepia -> Midnight Slate.
     */
    fun cycleStudyReadingTheme(context: Context): AppThemeMode {
        val next = when (getResolvedThemeKey(context)) {
            "abhyas-dark", "amoled" -> AppThemeMode.LIGHT
            "cyber" -> AppThemeMode.EYE_SHIELD
            "eye-shield" -> AppThemeMode.LIGHT
            "abhyas-light", "light" -> AppThemeMode.EDITORIAL
            "editorial" -> AppThemeMode.SEPIA
            "sepia" -> AppThemeMode.MIDNIGHT
            else -> AppThemeMode.AMOLED_DARK
        }
        setThemeMode(context, next)
        return next
    }

    fun getDefaultSubjectId(context: Context): String {
        val preferences = prefs(context)
        val savedSubjectId = preferences.getString(KEY_DEFAULT_SUBJECT, "biology") ?: "biology"
        if (savedSubjectId in CORE_SUBJECT_IDS && isSubjectEnabled(context, savedSubjectId)) {
            return savedSubjectId
        }
        val enabledNow = getEnabledSubjects(context)
        val fallback = when (baseSubjectIdOf(savedSubjectId)) {
            "hindi", "urdu" -> {
                val langId = getActiveLanguageSubject(context).prefValue
                val sfx = classSuffixOf(savedSubjectId)
                val langCandidate = if (sfx.isNotEmpty() && langId + sfx in enabledNow) langId + sfx else langId
                if (langCandidate in enabledNow) langCandidate else enabledNow.firstOrNull() ?: "biology"
            }
            else -> if ("biology" in enabledNow) "biology" else if ("biology10" in enabledNow) "biology10" else if ("biology11" in enabledNow) "biology11" else enabledNow.firstOrNull() ?: "biology"
        }
        preferences.edit().putString(KEY_DEFAULT_SUBJECT, fallback).apply()
        return fallback
    }

    fun setDefaultSubjectId(context: Context, subjectId: String) {
        val safeSubjectId = subjectId.takeIf { it in CORE_SUBJECT_IDS && isSubjectEnabled(context, it) }
            ?: getEnabledSubjects(context).firstOrNull { it == "biology" || it == "biology10" || it == "biology11" }
            ?: getEnabledSubjects(context).firstOrNull()
            ?: "biology"
        prefs(context).edit().putString(KEY_DEFAULT_SUBJECT, safeSubjectId).apply()
    }

    fun getDefaultPrintPreset(context: Context): DefaultPrintPreset {
        return DefaultPrintPreset.fromPref(
            prefs(context).getString(KEY_DEFAULT_PRINT_PRESET, DefaultPrintPreset.EXAM.prefValue)
        )
    }

    fun setDefaultPrintPreset(context: Context, preset: DefaultPrintPreset) {
        prefs(context).edit().putString(KEY_DEFAULT_PRINT_PRESET, preset.prefValue).apply()
    }

    fun buildInitialPrintState(context: Context): PrintOptimizerState {
        val preset = when (getDefaultPrintPreset(context)) {
            DefaultPrintPreset.POCKET -> PrintOptimizerManager.pocketPreset()
            DefaultPrintPreset.EXAM -> PrintOptimizerManager.examPreset()
            DefaultPrintPreset.LARGE -> PrintOptimizerManager.largePrintPreset()
        }
        val orientation = when (getDefaultPdfOrientation(context)) {
            PageOrientation.LANDSCAPE -> PageOrientation.LANDSCAPE
            else -> PageOrientation.PORTRAIT
        }
        val base = preset.copy(
            orientation = orientation,
            columnCount = getDefaultPdfColumns(context),
            realPhysicalScale = isDefaultPhysicalRulerEnabled(context),
            studentFooterLabel = getPdfFooterLabel(context),
            useHandwrittenFont = isHandwrittenFontEnabled(context),
            pyqFilterMode = getPyqFilterMode(context),
            studyMedium = getStudyMedium(context)
        )
        val savedJson = prefs(context).getString(KEY_PRINT_SETTINGS_JSON, "").orEmpty()
        return if (savedJson.isNotBlank()) {
            try {
                applyPrintSettingsJson(base, JSONObject(savedJson)).copy(
                    studyMedium = getStudyMedium(context),
                    studentFooterLabel = getPdfFooterLabel(context)
                )
            } catch (_: Exception) {
                base
            }
        } else {
            base
        }
    }

    fun getPdfFooterLabel(context: Context): String =
        prefs(context).getString(KEY_PDF_FOOTER_LABEL, "").orEmpty()

    fun setPdfFooterLabel(context: Context, label: String) {
        prefs(context).edit().putString(KEY_PDF_FOOTER_LABEL, label.trim().take(100)).apply()
    }

    fun isDefaultPhysicalRulerEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_DEFAULT_RULER, false)

    fun setDefaultPhysicalRulerEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_DEFAULT_RULER, enabled).apply()
    }

    fun getDefaultPdfOrientation(context: Context): PageOrientation =
        if (prefs(context).getString(KEY_DEFAULT_ORIENTATION, "portrait") == "landscape") {
            PageOrientation.LANDSCAPE
        } else PageOrientation.PORTRAIT

    fun setDefaultPdfOrientation(context: Context, orientation: PageOrientation) {
        prefs(context).edit()
            .putString(KEY_DEFAULT_ORIENTATION, if (orientation == PageOrientation.LANDSCAPE) "landscape" else "portrait")
            .apply()
    }

    fun getDefaultPdfColumns(context: Context): Int =
        prefs(context).getInt(KEY_DEFAULT_COLUMNS, 2).coerceIn(1, 3)

    fun setDefaultPdfColumns(context: Context, columns: Int) {
        prefs(context).edit().putInt(KEY_DEFAULT_COLUMNS, columns.coerceIn(1, 3)).apply()
    }

    fun isKeepScreenAwakeEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_KEEP_SCREEN_AWAKE, false)

    fun setKeepScreenAwakeEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_KEEP_SCREEN_AWAKE, enabled).apply()
    }

    fun getDefaultPracticeMode(context: Context): String =
        prefs(context).getString(KEY_DEFAULT_PRACTICE_MODE, "timed")?.takeIf { it == "instant" } ?: "timed"

    fun setDefaultPracticeMode(context: Context, mode: String) {
        prefs(context).edit().putString(KEY_DEFAULT_PRACTICE_MODE, if (mode == "instant") "instant" else "timed").apply()
    }

    fun isHapticFeedbackEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_HAPTIC_FEEDBACK, true)

    fun setHapticFeedbackEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_HAPTIC_FEEDBACK, enabled).apply()
    }

    fun getSubjectiveEvaluator(context: Context): String =
        prefs(context).getString(KEY_SUBJECTIVE_EVALUATOR, "rubric")?.takeIf { it == "small_ai" } ?: "rubric"

    fun setSubjectiveEvaluator(context: Context, mode: String) {
        prefs(context).edit().putString(KEY_SUBJECTIVE_EVALUATOR, if (mode == "small_ai") "small_ai" else "rubric").apply()
    }

    fun isFloatingAiBubbleEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_FLOATING_AI_ENABLED, false)

    fun setFloatingAiBubbleEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_FLOATING_AI_ENABLED, enabled).apply()
    }

    fun getFloatingBubbleLastPosition(context: Context): Pair<Int, Int> {
        val sp = prefs(context)
        return sp.getInt(KEY_FLOATING_AI_LAST_X, 0) to sp.getInt(KEY_FLOATING_AI_LAST_Y, 0)
    }

    fun setFloatingBubbleLastPosition(context: Context, x: Int, y: Int) {
        prefs(context).edit().putInt(KEY_FLOATING_AI_LAST_X, x).putInt(KEY_FLOATING_AI_LAST_Y, y).apply()
    }

    fun getTtsSpeechRate(context: Context): Float =
        prefs(context).getFloat(KEY_TTS_SPEECH_RATE, 1.0f).coerceIn(0.75f, 1.75f)

    fun setTtsSpeechRate(context: Context, rate: Float) {
        prefs(context).edit().putFloat(KEY_TTS_SPEECH_RATE, rate.coerceIn(0.75f, 1.75f)).apply()
    }

    fun getStudentName(context: Context): String {
        val sp = prefs(context)
        val saved = if (sp.contains(KEY_STUDENT_NAME)) {
            sp.getString(KEY_STUDENT_NAME, "").orEmpty().trim().take(48)
        } else {
            ""
        }
        if (saved.isNotBlank() && !saved.equals("Student", ignoreCase = true)) return saved
        // No saved profile name yet (e.g. first-run onboarding): fall back to the
        // signed-in Google account's real display name so onboarding/top-bar show
        // the user's actual name instead of the generic "Student" placeholder.
        val googleName = runCatching {
            GoogleSignInManager.currentUser(context)?.displayName?.trim()?.take(48).orEmpty()
        }.getOrNull().orEmpty()
        if (googleName.isNotBlank() && !googleName.equals("Student", ignoreCase = true)) return googleName
        return saved.ifBlank { "Student" }
    }

    fun setStudentName(context: Context, name: String) {
        prefs(context).edit().putString(KEY_STUDENT_NAME, name.trim().take(48)).apply()
    }

    fun getCustomFlashcardsJson(context: Context): String {
        val raw = prefs(context).getString(KEY_CUSTOM_FLASHCARDS_JSON, "[]")
        return if (raw.isNullOrBlank()) "[]" else raw
    }

    fun saveCustomFlashcardsJson(context: Context, json: String) {
        try {
            val arr = org.json.JSONArray(json)
            prefs(context).edit().putString(KEY_CUSTOM_FLASHCARDS_JSON, arr.toString()).apply()
        } catch (_: Exception) {
            // Ignore malformed JSON array
        }
    }

    fun getGoalCategory(context: Context): String {
        val raw = prefs(context).getString(KEY_GOAL_CATEGORY, "board").orEmpty().trim().lowercase()
        return when (raw) {
            "entrance", "top_level_under10", "foundation_6_10" -> "entrance"
            "competitive", "competitive_entrances" -> "competitive"
            else -> "board"
        }
    }

    fun setGoalCategory(context: Context, goalCategory: String) {
        val norm = when (goalCategory.trim().lowercase()) {
            "entrance", "top_level_under10", "foundation_6_10" -> "entrance"
            "competitive", "competitive_entrances" -> "competitive"
            else -> "board"
        }
        prefs(context).edit().putString(KEY_GOAL_CATEGORY, norm).apply()
    }

    fun getStudentBoard(context: Context): String {
        val raw = prefs(context).getString(KEY_STUDENT_BOARD, "BSEB").orEmpty().trim()
        return when (raw.uppercase()) {
            "CBSE", "NCERT" -> "CBSE"
            "ICSE" -> "ICSE"
            "STATE BOARD", "STATE" -> "State Board"
            else -> "BSEB"
        }
    }

    fun setStudentBoard(context: Context, board: String) {
        val norm = when (board.trim().uppercase()) {
            "CBSE", "NCERT" -> "CBSE"
            "ICSE" -> "ICSE"
            "STATE BOARD", "STATE" -> "State Board"
            else -> "BSEB"
        }
        prefs(context).edit().putString(KEY_STUDENT_BOARD, norm).apply()
    }

    fun getClassLevel(context: Context): String {
        val raw = prefs(context).getString(KEY_CLASS_LEVEL, "").orEmpty().trim().removeSuffix("th")
        if (raw in setOf("6", "7", "8", "9", "10", "11", "12")) return raw
        val subs = getEnabledSubjects(context)
        val firstSuffix = subs.firstNotNullOfOrNull { classSuffixOf(it).takeIf { s -> s.isNotEmpty() } } ?: ""
        return when {
            firstSuffix in setOf("6", "7", "8", "9", "10") -> firstSuffix
            firstSuffix == "cb11" || firstSuffix == "bseb11" || firstSuffix == "11" -> "11"
            else -> "12"
        }
    }

    fun setClassLevel(context: Context, classLevel: String) {
        val clean = classLevel.trim().removeSuffix("th")
        val norm = if (clean in setOf("6", "7", "8", "9", "10", "11", "12")) clean else "12"
        prefs(context).edit().putString(KEY_CLASS_LEVEL, norm).apply()
    }

    fun getStudentStream(context: Context): String {
        val raw = prefs(context).getString(KEY_STREAM, "pcmb").orEmpty().trim().lowercase()
        return if (raw in setOf("pcmb", "pcm", "pcb", "custom")) raw else "pcmb"
    }

    fun setStudentStream(context: Context, stream: String) {
        val clean = stream.trim().lowercase()
        val norm = if (clean in setOf("pcmb", "pcm", "pcb", "custom")) clean else "pcmb"
        prefs(context).edit().putString(KEY_STREAM, norm).apply()
    }

    fun getTargetTrackId(context: Context): String =
        prefs(context).getString(KEY_TARGET_TRACK_ID, "bseb_science").orEmpty().trim().ifBlank { "bseb_science" }

    fun setTargetTrackId(context: Context, trackId: String) {
        val clean = trackId.trim().take(64).ifBlank { "bseb_science" }
        prefs(context).edit().putString(KEY_TARGET_TRACK_ID, clean).apply()
    }

    /**
     * Fixed (compulsory) subject bases for competitive exams. Pattern for
     * every competitive track: dashboard and Notes show ONLY these subjects.
     * Mirrors the portal catalog (ABHYAS_TRACKS recommendedSubjects);
     * under-10 tracks additionally keep the active language subject.
     * Returns null for board profiles (no filtering).
     */
    fun competitiveFixedBasesFor(goalCategory: String, trackId: String, languageBase: String = "hindi"): List<String>? {
        val core4 = listOf("physics", "chemistry", "biology", "mathematics")
        val lang = if (languageBase == "urdu") "urdu" else "hindi"
        val fixed = when (trackId.trim()) {
            "neet_ug" -> listOf("biology", "chemistry", "physics")
            "jee_main_adv" -> listOf("physics", "chemistry", "mathematics")
            "iiser_iat", "iat_iiser", "board_neet_jee", "senior_olympiads", "olympiad_pcmb" -> core4
            "cuet_ug" -> core4 + "english"
            "ioqm_imo" -> listOf("mathematics")
            "navodaya_jnvst", "sainik_school", "rms_cet", "nmms_scholarship", "junior_olympiads",
            "simultala", "amu_entrance", "jmi_entrance", "emrs_selection", "private_school_olympiads" ->
                if (lang in core4) core4 else core4 + lang
            else -> null
        }
        if (fixed != null) return fixed
        return when (goalCategory.trim().lowercase()) {
            "competitive" -> if (lang in core4) core4 else core4 + lang
            "entrance" -> core4
            else -> null
        }
    }

    fun getCompetitiveFixedSubjectBases(context: Context): List<String>? =
        competitiveFixedBasesFor(getGoalCategory(context), getTargetTrackId(context), getActiveLanguageSubject(context).prefValue)

    fun getFeatureControlsJson(context: Context): String {
        val raw = prefs(context).getString(KEY_FEATURE_CONTROLS_JSON, "{}").orEmpty()
        return if (raw.isBlank()) "{}" else raw
    }

    fun setFeatureControlsJson(context: Context, json: String) {
        runCatching {
            val obj = JSONObject(json.ifBlank { "{}" })
            prefs(context).edit().putString(KEY_FEATURE_CONTROLS_JSON, obj.toString()).apply()
        }
    }

    private val COMPETITION_TRACK_IDS = setOf(
        "navodaya_jnvst", "sainik_school", "rms_cet", "nmms_scholarship",
        "junior_olympiads", "ioqm_imo", "simultala", "amu_entrance",
        "jmi_entrance", "emrs_selection", "private_school_olympiads",
        "neet_ug", "jee_main_adv", "iiser_iat", "olympiad_pcmb"
    )

    fun isOfficialNoticeAutofetchEligible(context: Context): Boolean {
        val cls = getClassLevel(context)
        if (cls in setOf("9", "10", "11", "12")) return true
        val goal = getGoalCategory(context)
        if (goal == "competitive" || goal == "entrance") return true
        val tid = getTargetTrackId(context)
        return tid in COMPETITION_TRACK_IDS
    }

    fun isFeatureEnabled(context: Context, featureId: String): Boolean {
        val raw = getFeatureControlsJson(context)
        val obj = runCatching { JSONObject(raw) }.getOrNull() ?: return true
        val scopesObj = obj.optJSONObject("scopes") ?: return true
        val cls = getClassLevel(context)
        val board = getStudentBoard(context)
        val goal = getGoalCategory(context)
        val tid = getTargetTrackId(context)
        val matchingScopes = mutableListOf("class_$cls")
        matchingScopes.add(
            when (board) {
                "BSEB" -> "board_bseb"
                "CBSE" -> "board_cbse"
                "ICSE" -> "board_icse"
                else -> "board_state"
            }
        )
        if (goal == "entrance" || tid in setOf(
                "navodaya_jnvst", "sainik_school", "rms_cet", "nmms_scholarship",
                "junior_olympiads", "ioqm_imo", "simultala", "amu_entrance",
                "jmi_entrance", "emrs_selection", "private_school_olympiads"
            )
        ) {
            matchingScopes.add("comp_under10")
        }
        if (goal == "competitive" || tid in setOf("neet_ug", "jee_main_adv", "iiser_iat", "olympiad_pcmb")) {
            matchingScopes.add("comp_senior")
        }
        for (scopeId in matchingScopes) {
            val sObj = scopesObj.optJSONObject(scopeId) ?: continue
            if (sObj.has(featureId) && !sObj.optBoolean(featureId, true)) {
                return false
            }
        }
        return true
    }

    fun isPortalGuestModeActive(context: Context): Boolean =
        prefs(context).getBoolean(KEY_PORTAL_GUEST_MODE, false)

    fun setPortalGuestModeActive(context: Context, active: Boolean) {
        prefs(context).edit().putBoolean(KEY_PORTAL_GUEST_MODE, active).apply()
    }

    fun isPolicyConsentAccepted(context: Context): Boolean =
        prefs(context).getBoolean(KEY_POLICY_CONSENT_ACCEPTED, false)

    fun setPolicyConsentAccepted(context: Context, accepted: Boolean) {
        prefs(context).edit().putBoolean(KEY_POLICY_CONSENT_ACCEPTED, accepted).apply()
    }

    fun saveRecentLoginIdentity(
        context: Context,
        identifier: String,
        displayName: String,
        provider: String,
    ) {
        val cleanId = identifier.trim().take(120)
        if (cleanId.isBlank()) return
        prefs(context).edit()
            .putString(KEY_RECENT_LOGIN_EMAIL, cleanId)
            .putString(KEY_RECENT_LOGIN_NAME, displayName.trim().take(64))
            .putString(KEY_RECENT_LOGIN_PROVIDER, provider.trim().take(32))
            .apply()
    }

    fun getRecentLoginEmail(context: Context): String =
        prefs(context).getString(KEY_RECENT_LOGIN_EMAIL, "").orEmpty()

    fun getRecentLoginName(context: Context): String =
        prefs(context).getString(KEY_RECENT_LOGIN_NAME, "").orEmpty()

    fun getRecentLoginProvider(context: Context): String =
        prefs(context).getString(KEY_RECENT_LOGIN_PROVIDER, "").orEmpty()

    fun clearRecentLoginIdentity(context: Context) {
        prefs(context).edit()
            .remove(KEY_RECENT_LOGIN_EMAIL)
            .remove(KEY_RECENT_LOGIN_NAME)
            .remove(KEY_RECENT_LOGIN_PROVIDER)
            .apply()
    }

    fun isOpenCodeEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_OPENCODE_ENABLED, true)

    fun setOpenCodeEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_OPENCODE_ENABLED, enabled).apply()
    }

    fun getOpenCodeProviderId(context: Context): String =
        prefs(context).getString(KEY_OPENCODE_PROVIDER, "opencode_zen").orEmpty().trim().ifBlank { "opencode_zen" }

    fun setOpenCodeProviderId(context: Context, providerId: String) {
        prefs(context).edit().putString(KEY_OPENCODE_PROVIDER, providerId.trim().take(48)).apply()
    }

    fun getOpenCodeBaseUrl(context: Context): String =
        prefs(context).getString(KEY_OPENCODE_BASE_URL, "https://opencode.ai/zen/v1").orEmpty().trim()

    fun setOpenCodeBaseUrl(context: Context, baseUrl: String) {
        prefs(context).edit().putString(KEY_OPENCODE_BASE_URL, baseUrl.trim().trimEnd('/').take(240)).apply()
    }

    fun getOpenCodeModel(context: Context): String =
        prefs(context).getString(KEY_OPENCODE_MODEL, "qwen3-coder").orEmpty().trim()

    fun setOpenCodeModel(context: Context, model: String) {
        prefs(context).edit().putString(KEY_OPENCODE_MODEL, model.trim().take(160)).apply()
    }

    fun isOpenCodePreferOnline(context: Context): Boolean =
        prefs(context).getBoolean(KEY_OPENCODE_PREFER_ONLINE, true)

    fun setOpenCodePreferOnline(context: Context, preferOnline: Boolean) {
        prefs(context).edit().putBoolean(KEY_OPENCODE_PREFER_ONLINE, preferOnline).apply()
    }

    fun getOfflineClassSyncMetaJson(context: Context): String =
        prefs(context).getString(KEY_OFFLINE_CLASS_SYNC_META, "{}").orEmpty().ifBlank { "{}" }

    fun setOfflineClassSyncMetaJson(context: Context, json: String) {
        runCatching {
            val clean = JSONObject(json.ifBlank { "{}" }).toString()
            prefs(context).edit().putString(KEY_OFFLINE_CLASS_SYNC_META, clean).apply()
        }
    }



    // App Update Scanning
    internal const val KEY_APP_UPDATE_AVAILABLE = "app_update_available_v1"
    internal const val KEY_APP_UPDATE_URL = "app_update_url_v1"
    internal const val KEY_APP_UPDATE_VERSION_CODE = "app_update_version_code_v1"
    internal const val KEY_APP_UPDATE_LAST_CHECK = "app_update_last_check_v1"

    fun isAppUpdateAvailable(context: Context): Boolean =
        prefs(context).getBoolean(KEY_APP_UPDATE_AVAILABLE, false)

    fun setAppUpdateAvailable(context: Context, available: Boolean) {
        prefs(context).edit().putBoolean(KEY_APP_UPDATE_AVAILABLE, available).apply()
    }

    fun getAppUpdateUrl(context: Context): String =
        prefs(context).getString(KEY_APP_UPDATE_URL, "").orEmpty()

    fun setAppUpdateUrl(context: Context, url: String) {
        prefs(context).edit().putString(KEY_APP_UPDATE_URL, url.trim()).apply()
    }

    fun getAppUpdateVersionCode(context: Context): Int =
        prefs(context).getInt(KEY_APP_UPDATE_VERSION_CODE, 0)

    fun setAppUpdateVersionCode(context: Context, versionCode: Int) {
        prefs(context).edit().putInt(KEY_APP_UPDATE_VERSION_CODE, versionCode).apply()
    }

    fun getAppUpdateLastCheck(context: Context): Long =
        prefs(context).getLong(KEY_APP_UPDATE_LAST_CHECK, 0L)

    fun setAppUpdateLastCheck(context: Context, timestamp: Long) {
    }
    
    }
