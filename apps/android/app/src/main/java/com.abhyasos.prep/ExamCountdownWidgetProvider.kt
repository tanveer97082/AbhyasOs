package com.abhyasos.prep

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Native Android Home Screen Widget displaying:
 * - Live AbhyasOS Exam Countdown (Days · Hours · Mins) synced from `/api/countdowns`
 *   (with 6-hour SharedPreferences cache and dynamic multi-year IST Board fallback)
 * - Next upcoming exam / subject date from the active schedule
 * - Today's 3-Step Target progress (X/3) and Target Board Score
 * Tapping anywhere on the widget launches AbhyasOS immediately.
 */
class ExamCountdownWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        val appCtx = context.applicationContext
        for (widgetId in appWidgetIds) {
            updateSingleWidget(appCtx, appWidgetManager, widgetId)
        }
        refreshFromApiAsyncIfStale(appCtx, goAsync())
    }

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        val appCtx = context.applicationContext
        updateAllWidgets(appCtx)
        refreshFromApiAsyncIfStale(appCtx, goAsync())
    }

    companion object {
        private val IST_TZ: TimeZone = TimeZone.getTimeZone("Asia/Kolkata")
        private const val PREFS_CACHE_NAME = "abhyas_widget_countdown_cache"
        private const val KEY_CACHED_JSON = "countdowns_json"
        private const val KEY_CACHED_AT_MS = "countdowns_fetched_at_ms"
        private const val KEY_CACHED_CLASS = "countdowns_class_filter"
        private const val API_REFRESH_TTL_MS = 6L * 60L * 60L * 1000L // 6 hours

        private val refreshExecutor = Executors.newSingleThreadExecutor()
        private val refreshInFlight = AtomicBoolean(false)

        private data class ApiCountdownSlot(
            val examId: String,
            val labelEn: String,
            val labelHi: String,
            val startMs: Long,
            val dateText: String,
            val year: Int
        )

        private data class SubjectMeta(
            val subjectId: String,
            val labelEn: String,
            val labelHi: String
        )

        private data class ExamDateSlot(
            val subjectId: String,
            val labelEn: String,
            val labelHi: String,
            val year: Int,
            val monthZeroBased: Int,
            val day: Int,
            val dateText: String
        )

        private val SUBJECT_ORDER = listOf(
            SubjectMeta("biology", "Biology", "जीव विज्ञान"),
            SubjectMeta("mathematics", "Mathematics", "गणित"),
            SubjectMeta("physics", "Physics", "भौतिकी"),
            SubjectMeta("english", "English", "अंग्रेज़ी"),
            SubjectMeta("chemistry", "Chemistry", "रसायन विज्ञान"),
            SubjectMeta("hindi", "Hindi", "हिंदी"),
            SubjectMeta("urdu", "Urdu", "उर्दू")
        )

        private val VERIFIED_FEB_DAYS = mapOf(
            2026 to listOf(2, 3, 4, 5, 6, 9, 10),
            2027 to listOf(2, 3, 4, 5, 6, 8, 9)
        )

        private fun computeFebExamDays(year: Int): List<Int> {
            VERIFIED_FEB_DAYS[year]?.let { return it }
            val days = mutableListOf<Int>()
            val cal = Calendar.getInstance(IST_TZ)
            var d = 2
            while (days.size < SUBJECT_ORDER.size && d <= 28) {
                cal.set(year, Calendar.FEBRUARY, d, 9, 30, 0)
                if (cal.get(Calendar.DAY_OF_WEEK) != Calendar.SUNDAY) {
                    days.add(d)
                }
                d++
            }
            return days
        }

        private fun buildScheduleForYear(year: Int): List<ExamDateSlot> {
            val days = computeFebExamDays(year)
            return SUBJECT_ORDER.mapIndexed { idx, meta ->
                val day = days.getOrElse(idx) { 2 + idx }
                ExamDateSlot(
                    subjectId = meta.subjectId,
                    labelEn = meta.labelEn,
                    labelHi = meta.labelHi,
                    year = year,
                    monthZeroBased = Calendar.FEBRUARY,
                    day = day,
                    dateText = "$day Feb $year"
                )
            }
        }

        private fun resolveActiveExamYear(nowMs: Long): Int {
            val cal = Calendar.getInstance(IST_TZ).apply { timeInMillis = nowMs }
            var candidate = cal.get(Calendar.YEAR).coerceAtLeast(2026)
            val schedule = buildScheduleForYear(candidate)
            val hasUpcoming = schedule.any { examStartMillis(it) > nowMs }
            if (!hasUpcoming) {
                candidate += 1
            }
            return candidate
        }

        private fun examStartMillis(slot: ExamDateSlot): Long {
            return Calendar.getInstance(IST_TZ).apply {
                set(slot.year, slot.monthZeroBased, slot.day, 9, 30, 0)
                set(Calendar.MILLISECOND, 0)
            }.timeInMillis
        }

        fun updateAllWidgets(context: Context) {
            val appCtx = context.applicationContext
            val manager = AppWidgetManager.getInstance(appCtx) ?: return
            val ids = manager.getAppWidgetIds(ComponentName(appCtx, ExamCountdownWidgetProvider::class.java))
            if (ids != null && ids.isNotEmpty()) {
                for (id in ids) {
                    updateSingleWidget(appCtx, manager, id)
                }
            }
        }

        fun requestPinWidget(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
            val manager = AppWidgetManager.getInstance(context) ?: return false
            if (!manager.isRequestPinAppWidgetSupported) return false
            val provider = ComponentName(context, ExamCountdownWidgetProvider::class.java)
            return runCatching {
                manager.requestPinAppWidget(provider, null, null)
            }.getOrDefault(false)
        }

        private fun cachePrefs(context: Context) =
            context.applicationContext.getSharedPreferences(PREFS_CACHE_NAME, Context.MODE_PRIVATE)

        private fun parseApiDateToIstMs(isoDate: String): Triple<Long, String, Int>? {
            val clean = isoDate.trim()
            if (!Regex("""^\d{4}-\d{2}-\d{2}$""").matches(clean)) return null
            val parts = clean.split("-")
            val y = parts[0].toIntOrNull() ?: return null
            val m = (parts[1].toIntOrNull() ?: return null) - 1
            val d = parts[2].toIntOrNull() ?: return null
            if (m !in 0..11 || d !in 1..31) return null
            val cal = Calendar.getInstance(IST_TZ).apply {
                isLenient = false
                set(y, m, d, 9, 30, 0)
                set(Calendar.MILLISECOND, 0)
            }
            val startMs = runCatching { cal.timeInMillis }.getOrNull() ?: return null
            val formatted = SimpleDateFormat("d MMM yyyy", Locale.US).apply {
                timeZone = IST_TZ
            }.format(Date(startMs))
            return Triple(startMs, formatted, y)
        }

        private fun resolveNearestApiCountdown(context: Context, nowMs: Long): ApiCountdownSlot? {
            val prefs = cachePrefs(context)
            val raw = prefs.getString(KEY_CACHED_JSON, null)?.takeIf { it.isNotBlank() } ?: return null
            val root = runCatching { JSONObject(raw) }.getOrNull() ?: return null
            val timers = root.optJSONArray("timers") ?: root.optJSONArray("countdowns") ?: return null
            var best: ApiCountdownSlot? = null
            for (i in 0 until timers.length()) {
                val obj = timers.optJSONObject(i) ?: continue
                if (!obj.optBoolean("active", true)) continue
                val dateStr = obj.optString("examDate", "")
                val parsed = parseApiDateToIstMs(dateStr) ?: continue
                val (startMs, dateText, year) = parsed
                if (startMs <= nowMs) continue
                val examId = obj.optString("examId", "").trim()
                val labelEn = obj.optString("examNameEn", examId).trim().ifBlank { examId }
                val labelHi = obj.optString("examNameHi", labelEn).trim().ifBlank { labelEn }
                if (best == null || startMs < best.startMs) {
                    best = ApiCountdownSlot(examId, labelEn, labelHi, startMs, dateText, year)
                }
            }
            return best
        }

        /**
         * Triggers a background refresh from `/api/countdowns` if cached data is missing,
         * stale (>6h), or from a different class filter. Never blocks the BroadcastReceiver
         * main thread; falls back cleanly to cache or built-in IST schedule offline.
         */
        fun refreshFromApiAsyncIfStale(context: Context, pendingResult: PendingResult?) {
            val appCtx = context.applicationContext
            val classFilter = AppPreferences.getClassLevel(appCtx).trim()
            val prefs = cachePrefs(appCtx)
            val lastAt = prefs.getLong(KEY_CACHED_AT_MS, 0L)
            val lastClass = prefs.getString(KEY_CACHED_CLASS, "").orEmpty()
            val nowMs = System.currentTimeMillis()
            val hasCache = !prefs.getString(KEY_CACHED_JSON, null).isNullOrBlank()
            val isFresh = hasCache && lastClass == classFilter && (nowMs - lastAt) in 0L..API_REFRESH_TTL_MS

            if (isFresh || !refreshInFlight.compareAndSet(false, true)) {
                runCatching { pendingResult?.finish() }
                return
            }

            refreshExecutor.execute {
                try {
                    val repo = NotesRepository(appCtx)
                    var raw = runCatching { repo.fetchCountdownTimers(classFilter = classFilter) }.getOrNull()
                    if (raw.isNullOrBlank() && classFilter.isNotEmpty()) {
                        raw = runCatching { repo.fetchCountdownTimers() }.getOrNull()
                    }
                    if (!raw.isNullOrBlank()) {
                        val validObj = runCatching { JSONObject(raw) }.getOrNull()
                        val hasTimers = validObj?.optJSONArray("timers")?.length()?.let { it > 0 } == true
                        if (hasTimers) {
                            prefs.edit()
                                .putString(KEY_CACHED_JSON, raw)
                                .putLong(KEY_CACHED_AT_MS, System.currentTimeMillis())
                                .putString(KEY_CACHED_CLASS, classFilter)
                                .apply()
                            updateAllWidgets(appCtx)
                        }
                    }
                } finally {
                    refreshInFlight.set(false)
                    runCatching { pendingResult?.finish() }
                }
            }
        }

        private fun updateSingleWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val enabledSubs = AppPreferences.getEnabledSubjects(context)
            val nowMs = System.currentTimeMillis()
            val activeYear = resolveActiveExamYear(nowMs)
            val yearSchedule = buildScheduleForYear(activeYear)

            val savedSubId = AppPreferences.getWidgetSubjectId(context).lowercase(Locale.US)
            val savedExamDate = AppPreferences.getWidgetExamDate(context)
            val locales = context.resources.configuration.locales
            val userLang = if (locales.size() > 0) locales.get(0).language ?: "en" else "en"
            val isEn = userLang != "hi"
            val activeSlots = yearSchedule.filter { it.subjectId in enabledSubs }
                .ifEmpty { yearSchedule }
            val overriddenSlot = if (savedSubId.isNotBlank()) {
                yearSchedule.firstOrNull { it.subjectId == savedSubId }
            } else {
                null
            }
            val nextBoardSlot = overriddenSlot?.takeIf { examStartMillis(it) > nowMs }
                ?: activeSlots.firstOrNull { examStartMillis(it) > nowMs }

            // Prefer synced `/api/countdowns` timer when user has not pinned a specific board subject.
            val apiSlot = if (savedSubId.isBlank() && savedExamDate.isBlank()) {
                resolveNearestApiCountdown(context, nowMs)
            } else {
                null
            }

            val displayYear = apiSlot?.year ?: activeYear
            val diffMs = when {
                apiSlot != null -> (apiSlot.startMs - nowMs).coerceAtLeast(0L)
                nextBoardSlot != null -> (examStartMillis(nextBoardSlot) - nowMs).coerceAtLeast(0L)
                else -> 0L
            }

            val days = diffMs / (1000L * 60L * 60L * 24L)
            val hours = (diffMs / (1000L * 60L * 60L)) % 24L
            val mins = (diffMs / (1000L * 60L)) % 60L

            val todayKey = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
                timeZone = IST_TZ
            }.format(Date(nowMs))
            val stepsDone = AppPreferences.getWidgetTargetDoneCount(context, todayKey)
            val targetBoardScore = AppPreferences.getTargetBoardScore(context)

            val views = RemoteViews(context.packageName, R.layout.widget_exam_countdown)
            views.setTextViewText(
                R.id.tvWidgetTitle,
                if (isEn) "AbhyasOS · Exam $displayYear" else "AbhyasOS · परीक्षा $displayYear"
            )
            views.setTextViewText(
                R.id.tvWidgetTargetBadge,
                if (stepsDone >= 3) "🎯 3/3 ✓" else "🎯 $stepsDone/3"
            )
            views.setTextViewText(R.id.tvWidgetDays, days.toString())
            views.setTextViewText(R.id.tvWidgetHours, String.format(Locale.US, "%02d", hours))
            views.setTextViewText(R.id.tvWidgetMins, String.format(Locale.US, "%02d", mins))

            views.setTextViewText(
                R.id.tvWidgetNextExam,
                when {
                    apiSlot != null -> {
                        val examLabel = if (isEn) apiSlot.labelEn else apiSlot.labelHi
                        if (isEn) "Next: $examLabel · ${apiSlot.dateText}" else "अगला: $examLabel · ${apiSlot.dateText}"
                    }
                    nextBoardSlot != null -> {
                        val subLabel = if (isEn) nextBoardSlot.labelEn else nextBoardSlot.labelHi
                        val dateShown = savedExamDate.ifBlank { nextBoardSlot.dateText }
                        if (isEn) "Next: $subLabel · $dateShown" else "अगला: $subLabel · $dateShown"
                    }
                    else -> {
                        if (isEn) "All $activeYear Board Exams Completed 🎉" else "सभी $activeYear बोर्ड परीक्षाएँ पूर्ण 🎉"
                    }
                }
            )
            views.setTextViewText(
                R.id.tvWidgetGoalProgress,
                if (isEn) "Goal ${targetBoardScore}%+" else "लक्ष्य ${targetBoardScore}%+"
            )

            val launchIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            val pendingIntent = PendingIntent.getActivity(context, 2027, launchIntent, flags)
            views.setOnClickPendingIntent(R.id.widgetRoot, pendingIntent)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
