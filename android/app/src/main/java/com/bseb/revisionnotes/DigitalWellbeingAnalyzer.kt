package com.bseb.revisionnotes

import android.app.AppOpsManager
import android.app.NotificationManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import org.json.JSONArray
import org.json.JSONObject

/**
 * Digital Wellbeing analyzer for the Focus Shield engine.
 *
 * Reads the last 24 hours / 7 days of app usage via [UsageStatsManager],
 * classifies packages into Study vs Time-Pass buckets, computes a 0-100
 * Focus Index, and reports apps currently paused by the system
 * ([PackageManager.isPackageSuspended], Android 9+) or blocked by the
 * AbhyasOS Focus Shield (ReelBlocker accessibility rules).
 *
 * All results are returned as JSON for the WebView Focus Shield card via
 * the `getDigitalWellbeingReport()` JavascriptInterface. No usage data
 * ever leaves the device.
 */
object DigitalWellbeingAnalyzer {

    private enum class Bucket { STUDY, DISTRACTION, OTHER }

    private val STUDY_EXACT = setOf(
        "com.abhyasos.prep",
        "com.abhyasos.app",
        "com.bseb.revisionnotes",
        "com.google.android.calculator",
        "com.android.calculator2",
        "org.wikipedia",
        "com.duolingo",
        "com.photomath.android",
        "com.byjus.thelearningapp",
        "com.vedantu.learn",
        "com.unacademy.unacademy",
        "com.khanacademy.android",
        "org.coursera.android",
        "com.adobe.reader",
        "cn.wps.moffice_eng",
        "com.microsoft.office.word",
        "com.google.android.apps.docs",
        "com.google.android.apps.books",
        "in.org.ncert"
    )

    private val DISTRACTION_EXACT = setOf(
        "com.instagram.android",
        "com.google.android.youtube",
        "com.snapchat.android",
        "com.netflix.mediaclient",
        "in.hotstar",
        "com.amazon.avod.thirdpartyclient",
        "com.spotify.music",
        "com.zhiliaoapp.musically",
        "com.ss.android.ugc.trill"
    )

    private val STUDY_HINTS = listOf(
        "ncert", "byju", "vedantu", "unacademy", "khanacademy", "coursera",
        "udemy", "photomath", "wolfram", "calculator", "pdf", "epub",
        "kindle", "quizlet", "toppr", "doubtnut", "code", "notes"
    )

    private val DISTRACTION_HINTS = listOf(
        "instagram", "snapchat", "tiktok", "netflix", "hotstar",
        "primevideo", "spotify", "game", "games", "pubg", "freefire",
        "meme", "reels", "shorts"
    )

    fun hasUsageAccess(context: Context): Boolean {
        return try {
            val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
            val mode = appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
            mode == AppOpsManager.MODE_ALLOWED
        } catch (_: Exception) {
            false
        }
    }

    private fun classify(packageName: String, category: Int, ownPackage: String): Bucket {
        if (packageName == ownPackage) return Bucket.STUDY
        if (packageName in STUDY_EXACT) return Bucket.STUDY
        if (packageName in DISTRACTION_EXACT) return Bucket.DISTRACTION
        if (category == ApplicationInfo.CATEGORY_GAME) return Bucket.DISTRACTION
        val pkg = packageName.lowercase()
        if (DISTRACTION_HINTS.any { pkg.contains(it) }) return Bucket.DISTRACTION
        if (STUDY_HINTS.any { pkg.contains(it) }) return Bucket.STUDY
        // Note: ApplicationInfo has no CATEGORY_EDUCATION constant on Android;
        // study classification above is package-name based.
        return Bucket.OTHER
    }

    private fun aggregateUsage(
        usageStatsManager: UsageStatsManager,
        interval: Int,
        beginMs: Long,
        endMs: Long
    ): Map<String, Long> {
        val totals = HashMap<String, Long>()
        try {
            val stats = usageStatsManager.queryUsageStats(interval, beginMs, endMs) ?: return totals
            for (stat in stats) {
                val pkg = stat.packageName ?: continue
                val foreground = stat.totalTimeInForeground
                if (foreground > 0) {
                    totals[pkg] = (totals[pkg] ?: 0L) + foreground
                }
            }
        } catch (_: Exception) {
            // Permission not granted yet — caller still gets an honest empty report.
        }
        return totals
    }

    private class BucketTotals(var studyMs: Long = 0L, var distractionMs: Long = 0L)

    private fun bucketTotals(
        context: Context,
        usageByPackage: Map<String, Long>,
        pm: PackageManager
    ): BucketTotals {
        val totals = BucketTotals()
        val ownPackage = context.packageName
        for ((pkg, ms) in usageByPackage) {
            val category = try {
                // ApplicationInfo.category requires API 26; app minSdk is 24.
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    pm.getApplicationInfo(pkg, 0).category
                } else {
                    ApplicationInfo.CATEGORY_UNDEFINED
                }
            } catch (_: Exception) {
                ApplicationInfo.CATEGORY_UNDEFINED
            }
            when (classify(pkg, category, ownPackage)) {
                Bucket.STUDY -> totals.studyMs += ms
                Bucket.DISTRACTION -> totals.distractionMs += ms
                Bucket.OTHER -> Unit
            }
        }
        return totals
    }

    /** 0-100 Focus Index: study share of (study + time-pass). No data -> 50 (neutral). */
    fun focusIndex(studyMs: Long, distractionMs: Long): Int {
        val total = studyMs + distractionMs
        if (total <= 0L) return 50
        return ((studyMs.toDouble() / total.toDouble()) * 100.0).toInt().coerceIn(0, 100)
    }

    fun verdictFor(index: Int, studyMs: Long, distractionMs: Long): String {
        if (studyMs + distractionMs <= 0L) return "No usage data yet"
        return when {
            index >= 60 -> "🟢 Focused Learner"
            index >= 35 -> "🟡 Moderate Distraction"
            else -> "🔴 High Time-Pass Alert"
        }
    }

    private fun fetchPausedApps(
        context: Context,
        pm: PackageManager,
        usage24h: Map<String, Long>,
        shieldBlockedPackages: Set<String>
    ): JSONArray {
        val result = JSONArray()
        try {
            val installed = pm.getInstalledPackages(0)
            data class Row(
                val pkg: String,
                val label: String,
                val dailyMs: Long,
                val suspended: Boolean,
                val blockedByShield: Boolean
            )

            val rows = ArrayList<Row>()
            for (info in installed) {
                val pkg = info.packageName ?: continue
                val suspended = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
                    runCatching { pm.isPackageSuspended(pkg) }.getOrDefault(false)
                val blocked = pkg in shieldBlockedPackages
                if (!suspended && !blocked) continue
                val label = runCatching {
                    val ai = pm.getApplicationInfo(pkg, 0)
                    pm.getApplicationLabel(ai).toString()
                }.getOrDefault(pkg)
                rows.add(Row(pkg, label, usage24h[pkg] ?: 0L, suspended, blocked))
            }
            rows.sortWith(
                compareByDescending<Row> { it.suspended }
                    .thenByDescending { it.dailyMs }
            )
            for (row in rows.take(50)) {
                result.put(
                    JSONObject().apply {
                        put("packageName", row.pkg)
                        put("label", row.label)
                        put("dailyMs", row.dailyMs)
                        put("suspended", row.suspended)
                        put("blockedByShield", row.blockedByShield)
                    }
                )
            }
        } catch (_: Exception) {
            // Package enumeration failed — return what we have (possibly empty).
        }
        return result
    }

    /**
     * Full wellbeing report JSON consumed by the WebView Focus Shield card.
     * [shieldBlockedPackages] are the packages the AbhyasOS Focus Shield
     * currently blocks (Instagram/YouTube per user toggles).
     */
    fun buildReportJson(context: Context, shieldBlockedPackages: Set<String>): String {
        val pm = context.packageManager
        val usageAccess = hasUsageAccess(context)
        val usageStatsManager =
            context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager

        val now = System.currentTimeMillis()
        val dayAgo = now - 24L * 60L * 60L * 1000L
        val weekAgo = now - 7L * 24L * 60L * 60L * 1000L

        val usage24h = if (usageStatsManager != null && usageAccess) {
            aggregateUsage(usageStatsManager, UsageStatsManager.INTERVAL_DAILY, dayAgo, now)
        } else {
            emptyMap()
        }
        val usage7d = if (usageStatsManager != null && usageAccess) {
            aggregateUsage(usageStatsManager, UsageStatsManager.INTERVAL_WEEKLY, weekAgo, now)
        } else {
            emptyMap()
        }

        val totals24h = bucketTotals(context, usage24h, pm)
        val totals7d = bucketTotals(context, usage7d, pm)
        val index24h = focusIndex(totals24h.studyMs, totals24h.distractionMs)
        val index7d = focusIndex(totals7d.studyMs, totals7d.distractionMs)

        val pausedApps = fetchPausedApps(context, pm, usage24h, shieldBlockedPackages)
        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        val dndFilter = try {
            notificationManager?.currentInterruptionFilter
                ?: NotificationManager.INTERRUPTION_FILTER_UNKNOWN
        } catch (_: Exception) {
            NotificationManager.INTERRUPTION_FILTER_UNKNOWN
        }
        var anySuspended = false
        for (i in 0 until pausedApps.length()) {
            if (pausedApps.optJSONObject(i)?.optBoolean("suspended") == true) {
                anySuspended = true
                break
            }
        }
        val nativeFocusActive =
            (dndFilter != NotificationManager.INTERRUPTION_FILTER_ALL &&
                dndFilter != NotificationManager.INTERRUPTION_FILTER_UNKNOWN) || anySuspended

        return JSONObject().apply {
            put("focusIndex24h", index24h)
            put("focusIndex7d", index7d)
            put("studyMs24h", totals24h.studyMs)
            put("distractionMs24h", totals24h.distractionMs)
            put("studyMs7d", totals7d.studyMs)
            put("distractionMs7d", totals7d.distractionMs)
            put("verdict", verdictFor(index24h, totals24h.studyMs, totals24h.distractionMs))
            put("hasUsageAccess", usageAccess)
            put("dndFilter", dndFilter)
            put("nativeFocusActive", nativeFocusActive)
            put("suspendedApps", pausedApps)
        }.toString()
    }

    /**
     * Phone Focus / Do-Not-Disturb state for the launch gate.
     * `focusOff` is true when the interruption filter is
     * [NotificationManager.INTERRUPTION_FILTER_ALL] (DND/Focus not engaged).
     */
    fun buildPhoneFocusStateJson(context: Context): String {
        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        val filter = try {
            notificationManager?.currentInterruptionFilter ?:
                NotificationManager.INTERRUPTION_FILTER_UNKNOWN
        } catch (_: Exception) {
            NotificationManager.INTERRUPTION_FILTER_UNKNOWN
        }
        val wellbeingInstalled = try {
            context.packageManager.getPackageInfo("com.google.android.apps.wellbeing", 0)
            true
        } catch (_: Exception) {
            false
        }
        return JSONObject().apply {
            put("dndFilter", filter)
            put("focusOff", filter == NotificationManager.INTERRUPTION_FILTER_ALL)
            put("anySuspended", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
                DISTRACTION_EXACT.any { pkg ->
                    runCatching { context.packageManager.isPackageSuspended(pkg) }.getOrDefault(false)
                })
            put("nativeFocusActive", (filter != NotificationManager.INTERRUPTION_FILTER_ALL &&
                filter != NotificationManager.INTERRUPTION_FILTER_UNKNOWN) ||
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
                    DISTRACTION_EXACT.any { pkg ->
                        runCatching { context.packageManager.isPackageSuspended(pkg) }.getOrDefault(false)
                    }))
            put("wellbeingInstalled", wellbeingInstalled)
        }.toString()
    }
}
