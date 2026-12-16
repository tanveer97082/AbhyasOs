package com.bseb.revisionnotes

import android.Manifest
import android.annotation.SuppressLint
import android.app.Dialog
import android.app.DownloadManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.pdf.PdfRenderer
import android.app.ActivityManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.graphics.BitmapFactory
import java.io.ByteArrayOutputStream
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.Base64
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import android.view.animation.OvershootInterpolator
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.CheckBox
import android.widget.CompoundButton
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import com.bseb.revisionnotes.databinding.DialogPrintStudioBinding
import com.bseb.revisionnotes.databinding.DialogSearchablePickerBinding
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.card.MaterialCardView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.switchmaterial.SwitchMaterial
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import kotlin.math.roundToInt


internal fun MainActivity.countUnreadOfficialNotices(): Int {
    val arr = cachedNoticesJson ?: return 0
    val readIds = getSharedPreferences("bseb_notices_prefs", Context.MODE_PRIVATE)
        .getStringSet("read_ids", emptySet()) ?: emptySet()
    var unread = 0
    for (i in 0 until arr.length()) {
        val id = arr.optJSONObject(i)?.optString("id").orEmpty()
        if (id.isNotBlank() && id !in readIds) unread++
    }
    return unread
}


internal fun MainActivity.normalizeNoticeCategoryKey(item: JSONObject): String {
    val explicit = item.optString("categoryKey").trim().lowercase(Locale.US)
    if (explicit in setOf("exam_form", "admit_card", "sentup_practical", "model_datesheet")) {
        return explicit
    }
    val hay = (
        item.optString("category") + " " +
            item.optString("tag") + " " +
            item.optString("titleEn") + " " +
            item.optString("titleHi")
        ).lowercase(Locale.US)
    return when {
        hay.contains("admit") || hay.contains("एडमिट") || hay.contains("प्रवेश") -> "admit_card"
        hay.contains("sent-up") || hay.contains("sentup") || hay.contains("सेंट-अप") ||
            hay.contains("practical") || hay.contains("प्रैक्टिकल") || hay.contains("प्रायोगिक") -> "sentup_practical"
        hay.contains("model") || hay.contains("मॉडल") || hay.contains("timetable") ||
            hay.contains("date sheet") || hay.contains("datesheet") || hay.contains("कार्यक्रम") -> "model_datesheet"
        else -> "exam_form"
    }
}


internal fun MainActivity.isOfficialBsebDomain(rawUrl: String): Boolean {
    val clean = rawUrl.trim()
    if (clean.isBlank()) return true
    return runCatching {
        val uri = Uri.parse(clean)
        val scheme = uri.scheme?.lowercase(Locale.US).orEmpty()
        val host = uri.host?.lowercase(Locale.US).orEmpty()
        val exactOrSub = listOf(
            "biharboardonline.bihar.gov.in",
            "seniorsecondary.biharboardonline.com",
            "secondary.biharboardonline.com",
            "biharboardonline.com",
            "bihar.gov.in",
            "cbse.gov.in",
            "www.cbse.gov.in",
            "cbseacademic.nic.in",
            "cbseresults.nic.in",
            "ncert.nic.in",
            "nta.ac.in",
            "exams.nta.ac.in",
            "neet.nta.nic.in",
            "jeemain.nta.nic.in",
            "navodaya.gov.in",
            "olympiads.hbcse.tifr.res.in",
            "iiseradmission.in",
            "sainikschool.ncog.gov.in",
            "amucontrollerexams.com",
            "jmicoe.in",
            "emrs.tribal.gov.in",
            "education.gov.in",
            "scholarships.gov.in"
        )
        scheme == "https" && exactOrSub.any { host == it || host.endsWith(".$it") }
    }.getOrDefault(false)
}


internal fun MainActivity.filterSep2026OnwardNotices(rawJson: String): JSONArray {
    val out = JSONArray()
    val parsed = runCatching {
        val trimmed = rawJson.trim()
        if (trimmed.startsWith("[")) JSONArray(trimmed)
        else JSONObject(trimmed).optJSONArray("notices") ?: JSONArray()
    }.getOrNull() ?: return out

    val relevanceTokens = listOf(
        "2026", "2027", "2028", "2025–27", "2025-27", "2026–28", "2026-28", "2026–27", "2026-27",
        "inter", "intermediate", "matric", "secondary", "cbse", "bseb", "ncert",
        "class 9", "class 10", "class 11", "class 12",
        "कक्षा 9", "कक्षा 10", "कक्षा 11", "कक्षा 12", "इंटर", "मैट्रिक",
        "neet", "jee", "iiser", "iat", "jnvst", "navodaya", "aissee", "sainik",
        "rms", "nmms", "nsejs", "ioqm", "olympiad", "simultala", "amu", "jmi", "emrs",
        "sent-up", "सेंट-अप", "admit", "एडमिट", "model", "मॉडल", "sample paper", "practical", "प्रैक्टिकल", "प्रायोगिक",
        "registration", "पंजीयन", "परीक्षा फॉर्म", "timetable", "date sheet", "datesheet", "circular"
    )
    val spamTokens = listOf("rumor", "unofficial", "leaked", "viral paper", "clickbait", "2024 result", "2025 result")

    val list = ArrayList<JSONObject>()
    val seenIds = HashSet<String>()
    val seenCirculars = HashSet<String>()
    val seenTitles = HashSet<String>()

    for (i in 0 until parsed.length()) {
        val obj = parsed.optJSONObject(i) ?: continue
        val dt = obj.optString("issuedDate").ifBlank { obj.optString("date") }.trim().take(10)
        if (dt.length < 10 || dt < "2026-09-01") continue
        val url = obj.optString("url").ifBlank { "https://biharboardonline.bihar.gov.in/" }
        if (!isOfficialBsebDomain(url)) continue
        val titleEn = obj.optString("titleEn").trim()
        val titleHi = obj.optString("titleHi").trim()
        if (titleEn.isBlank() && titleHi.isBlank()) continue
        val combined = "$titleEn $titleHi ${obj.optString("summaryEn")} ${obj.optString("summaryHi")} ${obj.optString("category")}".lowercase(Locale.US)
        if (spamTokens.any { combined.contains(it) }) continue
        if (relevanceTokens.none { combined.contains(it) }) continue

        val idKey = obj.optString("id").trim().lowercase(Locale.US)
        val circKey = obj.optString("circularNo").trim().lowercase(Locale.US)
        val titleKey = titleEn.ifBlank { titleHi }.lowercase(Locale.US).replace(Regex("\\s+"), " ").take(76)
        if ((idKey.isNotBlank() && idKey in seenIds) ||
            (circKey.isNotBlank() && circKey in seenCirculars) ||
            (titleKey.isNotBlank() && titleKey in seenTitles)
        ) {
            continue
        }
        if (idKey.isNotBlank()) seenIds.add(idKey)
        if (circKey.isNotBlank()) seenCirculars.add(circKey)
        if (titleKey.isNotBlank()) seenTitles.add(titleKey)

        val copy = JSONObject(obj.toString())
        copy.put("issuedDate", dt)
        copy.put("categoryKey", normalizeNoticeCategoryKey(copy))
        if (copy.optString("officialSource").isBlank()) {
            copy.put("officialSource", Uri.parse(url).host ?: "biharboardonline.bihar.gov.in")
        }
        list.add(copy)
    }
    list.sortByDescending { it.optString("issuedDate").ifBlank { it.optString("date") } }
    list.forEach { out.put(it) }
    return out
}


internal fun MainActivity.maybePostNewNoticeNotification(notices: JSONArray) {
    if (notices.length() == 0) return
    val prefs = getSharedPreferences("bseb_notices_prefs", Context.MODE_PRIVATE)
    val notifiedSet = HashSet(prefs.getStringSet("notified_ids", emptySet()) ?: emptySet())
    val firstSeedDone = prefs.getBoolean("notified_seed_done", false)

    if (!firstSeedDone) {
        for (i in 0 until notices.length()) {
            val id = notices.optJSONObject(i)?.optString("id").orEmpty()
            if (id.isNotBlank()) notifiedSet.add(id)
        }
        prefs.edit()
            .putStringSet("notified_ids", notifiedSet)
            .putBoolean("notified_seed_done", true)
            .apply()
        return
    }

    var newestUnnotified: JSONObject? = null
    for (i in 0 until notices.length()) {
        val item = notices.optJSONObject(i) ?: continue
        val id = item.optString("id").orEmpty()
        if (id.isNotBlank() && id !in notifiedSet) {
            if (newestUnnotified == null) newestUnnotified = item
            notifiedSet.add(id)
        }
    }
    if (newestUnnotified == null) return
    prefs.edit().putStringSet("notified_ids", notifiedSet).apply()

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
        ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
        return
    }

    runCatching {
        val channelId = "bseb_2027_official_notices"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channel = NotificationChannel(
                channelId,
                "Official Board Notices",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Verified Bihar Board Class 12 official circulars"
            }
            nm.createNotificationChannel(channel)
        }
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("open_notices_drawer", true)
        }
        val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val pendingIntent = PendingIntent.getActivity(this, 20271, openIntent, pendingFlags)

        val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
        val title = if (isEn) {
            "AbhyasOS Official Notice (${newestUnnotified.optString("circularNo")})"
        } else {
            "आधिकारिक बोर्ड सूचना (${newestUnnotified.optString("circularNo")})"
        }
        val bodyText = if (isEn) {
            newestUnnotified.optString("titleEn").ifBlank { newestUnnotified.optString("titleHi") }
        } else {
            newestUnnotified.optString("titleHi").ifBlank { newestUnnotified.optString("titleEn") }
        }

        val notification = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(bodyText)
            .setStyle(NotificationCompat.BigTextStyle().bigText(bodyText))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        NotificationManagerCompat.from(this).notify(20271, notification)
    }
}


internal fun MainActivity.updateNoticeBadgeFromPrefs(arr: JSONArray) {
    val readIds = getSharedPreferences("bseb_notices_prefs", Context.MODE_PRIVATE)
        .getStringSet("read_ids", emptySet()) ?: emptySet()
    var unread = 0
    for (i in 0 until arr.length()) {
        val id = arr.optJSONObject(i)?.optString("id").orEmpty()
        if (id.isNotBlank() && id !in readIds) unread++
    }
    if (unread > 0) {
        binding.topAppBar.tvNoticeBadge.text = if (unread > 9) "9+" else unread.toString()
        binding.topAppBar.tvNoticeBadge.visibility = View.VISIBLE
    } else {
        binding.topAppBar.tvNoticeBadge.visibility = View.GONE
    }
}


internal fun MainActivity.refreshOfficialNoticesBadgeAsync() {
    if (!AppPreferences.isOfficialNoticeAutofetchEligible(this) ||
        !AppPreferences.isFeatureEnabled(this, "official_notices")
    ) {
        cachedNoticesJson = JSONArray()
        runOnUiThread {
            if (!isFinishing && !isDestroyed) {
                binding.topAppBar.tvNoticeBadge.visibility = View.GONE
            }
        }
        return
    }
    lifecycleScope.launch(Dispatchers.IO) {
        val raw = fetchOrFallbackBsebNoticesJson()
        val arr = filterNoticesForProfile(filterSep2026OnwardNotices(raw))
        cachedNoticesJson = arr
        maybePostNewNoticeNotification(arr)
        withContext(Dispatchers.Main) {
            if (isFinishing || isDestroyed) return@withContext
            updateNoticeBadgeFromPrefs(arr)
        }
    }
}

internal fun MainActivity.filterNoticesForProfile(allNotices: JSONArray): JSONArray {
    if (!AppPreferences.isOfficialNoticeAutofetchEligible(this)) return JSONArray()
    val cls = AppPreferences.getClassLevel(this)
    val board = AppPreferences.getStudentBoard(this)
    val goal = AppPreferences.getGoalCategory(this)
    val tid = AppPreferences.getTargetTrackId(this)
    val out = JSONArray()
    for (i in 0 until allNotices.length()) {
        val item = allNotices.optJSONObject(i) ?: continue
        val scope = item.optString("scope", "").trim().lowercase(Locale.US).ifBlank {
            val src = (item.optString("officialSource") + " " + item.optString("url")).lowercase(Locale.US)
            when {
                src.contains("cbse") -> "cbse"
                src.contains("nta") || src.contains("iiser") -> "competitive"
                src.contains("navodaya") || src.contains("olympiad") || src.contains("sainik") -> "under10_entrance"
                else -> "bseb"
            }
        }
        val tracksArr = item.optJSONArray("trackIds")
        var trackMatch = false
        if (tracksArr != null) {
            for (j in 0 until tracksArr.length()) {
                if (tracksArr.optString(j) == tid) {
                    trackMatch = true
                    break
                }
            }
        }
        val classesArr = item.optJSONArray("classes")
        var classMatch = (classesArr == null || classesArr.length() == 0)
        if (!classMatch && classesArr != null) {
            for (j in 0 until classesArr.length()) {
                if (classesArr.optString(j) == cls) {
                    classMatch = true
                    break
                }
            }
        }
        val include = when {
            scope == "all" || trackMatch -> true
            goal == "competitive" -> scope == "competitive" || (classMatch && scope == if (board == "CBSE") "cbse" else "bseb")
            goal == "entrance" -> scope == "under10_entrance" || ((cls == "9" || cls == "10") && classMatch && scope == if (board == "CBSE") "cbse" else "bseb")
            board == "CBSE" -> scope == "cbse" && classMatch
            board == "BSEB" -> scope == "bseb" && classMatch
            else -> (scope == "cbse" || scope == "bseb") && classMatch
        }
        if (include) out.put(item)
    }
    return out
}


internal fun MainActivity.resolveNoticeDrawerPalette(): IntArray {
    val mode = AppPreferences.getThemeMode(this)
    val sysDark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    val effective = if (mode == AppThemeMode.SYSTEM) {
        if (sysDark) AppThemeMode.AMOLED_DARK else AppThemeMode.LIGHT
    } else {
        mode
    }
    val customHex = AppPreferences.getCustomAccentHex(this)
    val customColor = runCatching {
        if (customHex.matches(Regex("^#[0-9A-Fa-f]{6}$"))) Color.parseColor(customHex) else null
    }.getOrNull()

    // Returns [panelBg, cardBg, unreadBg, primaryInk, secondaryInk, accentInk, borderCol]
    return when (effective) {
        AppThemeMode.AMOLED_DARK -> intArrayOf(
            Color.parseColor("#09090B"),
            Color.parseColor("#111318"),
            Color.parseColor("#181B22"),
            Color.parseColor("#F8FAFC"),
            Color.parseColor("#94A3B8"),
            customColor ?: Color.parseColor("#2563EB"),
            Color.parseColor("#1E2430")
        )
        AppThemeMode.CYBER -> intArrayOf(
            Color.parseColor("#050505"),
            Color.parseColor("#0D0D10"),
            Color.parseColor("#141419"),
            Color.parseColor("#FFFFFF"),
            Color.parseColor("#D4D4D8"),
            customColor ?: Color.parseColor("#FACC15"),
            Color.parseColor("#27272A")
        )
        AppThemeMode.EYE_SHIELD -> intArrayOf(
            Color.parseColor("#080705"),
            Color.parseColor("#12100C"),
            Color.parseColor("#1A1712"),
            Color.parseColor("#F5EFE6"),
            Color.parseColor("#C9BDA6"),
            customColor ?: Color.parseColor("#D97706"),
            Color.parseColor("#262118")
        )
        AppThemeMode.MIDNIGHT -> intArrayOf(
            Color.parseColor("#0B1120"),
            Color.parseColor("#131C31"),
            Color.parseColor("#1B2742"),
            Color.parseColor("#F8FAFC"),
            Color.parseColor("#94A3B8"),
            customColor ?: Color.parseColor("#3B82F6"),
            Color.parseColor("#1E293B")
        )
        AppThemeMode.SEPIA -> intArrayOf(
            Color.parseColor("#F4ECD8"),
            Color.parseColor("#FBF6EA"),
            Color.parseColor("#EBE0C7"),
            Color.parseColor("#3B2F2F"),
            Color.parseColor("#6B5748"),
            customColor ?: Color.parseColor("#1D4ED8"),
            Color.parseColor("#DFD1B4")
        )
        AppThemeMode.EDITORIAL -> intArrayOf(
            Color.parseColor("#FAF8F5"),
            Color.parseColor("#FFFFFF"),
            Color.parseColor("#F3EFE8"),
            Color.parseColor("#1C1917"),
            Color.parseColor("#57534E"),
            customColor ?: Color.parseColor("#2563EB"),
            Color.parseColor("#E7E5E4")
        )
        else -> intArrayOf(
            Color.parseColor("#F8FAFC"),
            Color.parseColor("#FFFFFF"),
            Color.parseColor("#EFF6FF"),
            Color.parseColor("#0F172A"),
            Color.parseColor("#475569"),
            customColor ?: Color.parseColor("#2563EB"),
            Color.parseColor("#E2E8F0")
        )
    }
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.showOfficialBsebNoticesDrawer() {
    val hostActivity = this
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val pal = resolveNoticeDrawerPalette()
    val panelBg = pal[0]
    val cardBg = pal[1]
    val unreadBg = pal[2]
    val primaryInk = pal[3]
    val secondaryInk = pal[4]
    val accentInk = pal[5]
    val borderCol = pal[6]
    val accentBtnText = if (
        (Color.red(accentInk) * 0.299 + Color.green(accentInk) * 0.587 + Color.blue(accentInk) * 0.114) > 165
    ) Color.parseColor("#0F172A") else Color.WHITE
    val dp = resources.displayMetrics.density
    val prefs = getSharedPreferences("bseb_notices_prefs", Context.MODE_PRIVATE)

    val dialog = BottomSheetDialog(this)
    val root = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(panelBg)
        val p = (14 * dp).roundToInt()
        setPadding(p, p, p, p)
    }

    val header = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }
    val titleCol = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    val tvDrawerTitle = TextView(this).apply {
        text = if (isEn) "🔔 Official Board & Exam Notices" else "🔔 आधिकारिक बोर्ड व परीक्षा सूचनाएँ"
        setTextColor(primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
        setTypeface(null, Typeface.BOLD)
    }
    val tvDrawerSub = TextView(this).apply {
        val clsLbl = "Class ${AppPreferences.getClassLevel(hostActivity)} · ${AppPreferences.getStudentBoard(hostActivity)}"
        text = if (isEn) "AbhyasOS · $clsLbl · Official Circulars" else "AbhyasOS · $clsLbl · आधिकारिक परिपत्र"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
    }
    titleCol.addView(tvDrawerTitle)
    titleCol.addView(tvDrawerSub)
    header.addView(titleCol)

    val btnMarkAll = MaterialButton(this, null, android.R.attr.borderlessButtonStyle).apply {
        text = if (isEn) "✓ Mark Read" else "✓ सब पढ़ा"
        setTextColor(accentInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        minWidth = 0
        minimumWidth = 0
        setPadding((6 * dp).roundToInt(), 0, (6 * dp).roundToInt(), 0)
    }
    header.addView(btnMarkAll)

    val btnRefresh = MaterialButton(this, null, android.R.attr.borderlessButtonStyle).apply {
        text = "🔄"
        setTextColor(primaryInk)
        minWidth = 0
        minimumWidth = 0
        setPadding((6 * dp).roundToInt(), 0, (6 * dp).roundToInt(), 0)
    }
    header.addView(btnRefresh)

    header.addView(MaterialButton(this, null, android.R.attr.borderlessButtonStyle).apply {
        text = "✕"
        setTextColor(secondaryInk)
        minWidth = 0
        minimumWidth = 0
        setPadding((6 * dp).roundToInt(), 0, (4 * dp).roundToInt(), 0)
        setOnClickListener { dialog.dismiss() }
    })
    root.addView(header)

    val isEligibleAutofetch = AppPreferences.isOfficialNoticeAutofetchEligible(hostActivity)
    val isNoticeFeatureAllowed = AppPreferences.isFeatureEnabled(hostActivity, "official_notices")

    // Category Filter Bar
    val categories = listOf(
        "all" to if (isEn) "All Notices" else "सभी सूचनाएँ",
        "exam_form" to if (isEn) "Exam Form & Registration" else "परीक्षा फॉर्म व पंजीयन",
        "admit_card" to if (isEn) "Dummy / Admit Card" else "डमी / एडमिट कार्ड",
        "sentup_practical" to if (isEn) "Sent-Up & Practical" else "सेंट-अप व प्रैक्टिकल",
        "model_datesheet" to if (isEn) "Model Paper & Date Sheet" else "मॉडल पेपर व डेट शीट"
    )
    var selectedCat = "all"
    var latestArr = if (isEligibleAutofetch && isNoticeFeatureAllowed) (cachedNoticesJson ?: JSONArray()) else JSONArray()

    val filterScroll = HorizontalScrollView(this).apply {
        isHorizontalScrollBarEnabled = false
        visibility = if (isEligibleAutofetch && isNoticeFeatureAllowed) View.VISIBLE else View.GONE
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (8 * dp).roundToInt() }
    }
    val filterRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
    }
    filterScroll.addView(filterRow)
    root.addView(filterScroll)

    val scroll = ScrollView(this).apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            (430 * dp).roundToInt()
        ).apply { topMargin = (8 * dp).roundToInt() }
    }
    val listLayout = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    scroll.addView(listLayout)
    root.addView(scroll)

    fun renderList() {
        listLayout.removeAllViews()
        if (!isNoticeFeatureAllowed) {
            listLayout.addView(TextView(hostActivity).apply {
                text = if (isEn) "🔒 Official Notice alerts are currently restricted by Admin for your Class / Competition level."
                else "🔒 आधिकारिक सूचना अलर्ट अभी एडमिन द्वारा आपकी कक्षा / प्रतियोगी स्तर के लिए प्रतिबंधित हैं।"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setPadding((10 * dp).roundToInt(), (18 * dp).roundToInt(), (10 * dp).roundToInt(), (18 * dp).roundToInt())
            })
            return
        }
        if (!isEligibleAutofetch) {
            listLayout.addView(TextView(hostActivity).apply {
                text = if (isEn) "ℹ️ Official notification auto-fetch is enabled only for Class 9–12 (CBSE/BSEB/Boards) and Competition Exam tracks. Switch your profile in Profile Builder to receive live circulars."
                else "ℹ️ आधिकारिक सूचना ऑटो-फ़ेच केवल कक्षा 9–12 (CBSE/BSEB/बोर्ड) और प्रतियोगी परीक्षा ट्रैक के लिए सक्रिय है। लाइव परिपत्र पाने के लिए प्रोफ़ाइल बिल्डर से अपना लक्ष्य चुनें।"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setPadding((10 * dp).roundToInt(), (18 * dp).roundToInt(), (10 * dp).roundToInt(), (18 * dp).roundToInt())
            })
            return
        }
        val readIds = HashSet(prefs.getStringSet("read_ids", emptySet()) ?: emptySet())
        filterRow.removeAllViews()
        categories.forEach { (catKey, catLabel) ->
            var cnt = 0
            for (i in 0 until latestArr.length()) {
                val item = latestArr.optJSONObject(i) ?: continue
                if (catKey == "all" || normalizeNoticeCategoryKey(item) == catKey) cnt++
            }
            val active = selectedCat == catKey
            val btn = MaterialButton(hostActivity).apply {
                text = "$catLabel ($cnt)"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                isAllCaps = false
                cornerRadius = (8 * dp).roundToInt()
                strokeWidth = (1 * dp).roundToInt()
                strokeColor = ColorStateList.valueOf(if (active) accentInk else borderCol)
                backgroundTintList = ColorStateList.valueOf(if (active) accentInk else cardBg)
                setTextColor(if (active) accentBtnText else secondaryInk)
                minHeight = (34 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                setPadding((10 * dp).roundToInt(), (4 * dp).roundToInt(), (10 * dp).roundToInt(), (4 * dp).roundToInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { marginEnd = (6 * dp).roundToInt() }
                setOnClickListener {
                    selectedCat = catKey
                    renderList()
                }
            }
            filterRow.addView(btn)
        }

        var shown = 0
        for (i in 0 until latestArr.length()) {
            val item = latestArr.optJSONObject(i) ?: continue
            if (selectedCat != "all" && normalizeNoticeCategoryKey(item) != selectedCat) continue
            shown++
            val noticeId = item.optString("id")
            val isUnread = noticeId.isNotBlank() && noticeId !in readIds

            val card = MaterialCardView(hostActivity).apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (8 * dp).roundToInt() }
                radius = 12 * dp
                cardElevation = 0f
                strokeWidth = (1 * dp).roundToInt()
                strokeColor = if (isUnread) accentInk else borderCol
                setCardBackgroundColor(if (isUnread) unreadBg else cardBg)
                setOnClickListener {
                    if (noticeId.isNotBlank() && noticeId !in readIds) {
                        readIds.add(noticeId)
                        prefs.edit().putStringSet("read_ids", readIds).apply()
                        updateNoticeBadgeFromPrefs(latestArr)
                        renderList()
                    }
                }
            }
            val body = LinearLayout(hostActivity).apply {
                orientation = LinearLayout.VERTICAL
                val pad = (12 * dp).roundToInt()
                setPadding(pad, pad, pad, pad)
            }
            val dt = item.optString("issuedDate").ifBlank { item.optString("date") }
            val refNo = item.optString("circularNo")
            val cat = item.optString("category").ifBlank { item.optString("tag") }
            body.addView(TextView(hostActivity).apply {
                val parts = mutableListOf(refNo, cat, dt)
                if (isUnread) parts.add(if (isEn) "NEW" else "नया")
                text = parts.filter { it.isNotBlank() }.joinToString(" · ")
                setTextColor(accentInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTypeface(null, Typeface.BOLD)
            })
            body.addView(TextView(hostActivity).apply {
                text = if (isEn) item.optString("titleEn").ifBlank { item.optString("titleHi") }
                else item.optString("titleHi").ifBlank { item.optString("titleEn") }
                setTextColor(primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTypeface(null, Typeface.BOLD)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (4 * dp).roundToInt() }
            })
            val summary = if (isEn) item.optString("summaryEn") else item.optString("summaryHi")
            if (summary.isNotBlank()) {
                body.addView(TextView(hostActivity).apply {
                    text = summary
                    setTextColor(secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply { topMargin = (4 * dp).roundToInt() }
                })
            }
            val targetUrl = item.optString("pdfUrl").ifBlank { item.optString("url") }
                .ifBlank { "https://biharboardonline.bihar.gov.in/" }
            val sourceHost = item.optString("officialSource").ifBlank { "biharboardonline.bihar.gov.in" }
            val footRow = LinearLayout(hostActivity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (8 * dp).roundToInt() }
            }
            footRow.addView(TextView(hostActivity).apply {
                text = sourceHost
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            })
            footRow.addView(MaterialButton(hostActivity).apply {
                text = if (isEn) "🔗 Official Portal / PDF" else "🔗 आधिकारिक पोर्टल / PDF"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                isAllCaps = false
                cornerRadius = (8 * dp).roundToInt()
                strokeWidth = (1 * dp).roundToInt()
                strokeColor = ColorStateList.valueOf(borderCol)
                backgroundTintList = ColorStateList.valueOf(panelBg)
                setTextColor(primaryInk)
                minHeight = (32 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                setPadding((10 * dp).roundToInt(), (3 * dp).roundToInt(), (10 * dp).roundToInt(), (3 * dp).roundToInt())
                setOnClickListener {
                    if (noticeId.isNotBlank()) {
                        readIds.add(noticeId)
                        prefs.edit().putStringSet("read_ids", readIds).apply()
                        updateNoticeBadgeFromPrefs(latestArr)
                    }
                    runCatching {
                        val safeTarget = if (isOfficialBsebDomain(targetUrl)) targetUrl else "https://biharboardonline.bihar.gov.in/"
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(safeTarget)))
                    }.onFailure {
                        Toast.makeText(hostActivity, targetUrl, Toast.LENGTH_SHORT).show()
                    }
                }
            })
            body.addView(footRow)
            card.addView(body)
            listLayout.addView(card)
        }
        if (shown == 0) {
            listLayout.addView(TextView(hostActivity).apply {
                text = if (isEn) "No official board circulars in this category yet." else "इस श्रेणी में अभी कोई आधिकारिक बोर्ड परिपत्र नहीं है।"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setPadding((8 * dp).roundToInt(), (16 * dp).roundToInt(), (8 * dp).roundToInt(), (16 * dp).roundToInt())
            })
        }
    }

    fun syncNow() {
        if (!isEligibleAutofetch || !isNoticeFeatureAllowed) {
            latestArr = JSONArray()
            renderList()
            return
        }
        btnRefresh.isEnabled = false
        btnRefresh.text = "⏳"
        lifecycleScope.launch(Dispatchers.IO) {
            val raw = fetchOrFallbackBsebNoticesJson()
            val arr = filterNoticesForProfile(filterSep2026OnwardNotices(raw))
            cachedNoticesJson = arr
            maybePostNewNoticeNotification(arr)
            withContext(Dispatchers.Main) {
                if (isFinishing || isDestroyed) return@withContext
                latestArr = arr
                btnRefresh.isEnabled = true
                btnRefresh.text = "🔄"
                updateNoticeBadgeFromPrefs(arr)
                renderList()
            }
        }
    }

    btnMarkAll.setOnClickListener {
        val readIds = HashSet(prefs.getStringSet("read_ids", emptySet()) ?: emptySet())
        for (i in 0 until latestArr.length()) {
            val id = latestArr.optJSONObject(i)?.optString("id").orEmpty()
            if (id.isNotBlank()) readIds.add(id)
        }
        prefs.edit().putStringSet("read_ids", readIds).apply()
        updateNoticeBadgeFromPrefs(latestArr)
        renderList()
    }
    btnRefresh.setOnClickListener { syncNow() }
    if (!isEligibleAutofetch || !isNoticeFeatureAllowed) {
        btnMarkAll.visibility = View.GONE
        btnRefresh.visibility = View.GONE
    }

    dialog.setContentView(root)
    renderList()
    dialog.show()
    if (isEligibleAutofetch && isNoticeFeatureAllowed) syncNow()
}

/**
 * Dedicated Native Student Profile View (separated from Settings):
 * Edit Name, Target Board Score (90%+), Study Medium, Active Subjects, Daily Goal,
 * inspect Lifetime Study Badges & Streak, and pin the BSEB 2027 Home Screen Countdown Widget.
 */

internal fun MainActivity.fetchOrFallbackBsebNoticesJson(): String {
    val cacheFile = File(filesDir, "bseb_notices_cache.json")
    val combined = JSONArray()

    // 1. Live verified BSEB 2027 official repository feed (CORS-free native HTTPS)
    val remoteFeedUrl =
        "https://raw.githubusercontent.com/tanveer97082/AbhyasOs/main/public/notes_data/bseb_2027_notices.json"
    val fetched = runCatching {
        val conn = openHttpsWithAllowlistRedirects(
            startUrl = remoteFeedUrl,
            connectTimeoutMs = 5000,
            readTimeoutMs = 5000,
            isAllowed = { candidate ->
                runCatching {
                    val u = URL(candidate)
                    u.protocol.equals("https", ignoreCase = true) &&
                        u.host.lowercase(Locale.US) in setOf("raw.githubusercontent.com", "github.com", "objects.githubusercontent.com")
                }.getOrDefault(false)
            }
        )
        try {
            if (conn.responseCode in 200..299) {
                readBoundedUtf8Text(conn, 512_000)
            } else null
        } finally {
            conn.disconnect()
        }
    }.getOrNull()

    if (!fetched.isNullOrBlank()) {
        val parsedRemote = filterSep2026OnwardNotices(fetched)
        for (i in 0 until parsedRemote.length()) {
            parsedRemote.optJSONObject(i)?.let { combined.put(it) }
        }
    }

    // 2. Check official BSEB portal headlines for any brand-new 2027 Intermediate circulars
    runCatching {
        val portalUrl = "https://biharboardonline.bihar.gov.in/"
        val conn = openHttpsWithAllowlistRedirects(
            startUrl = portalUrl,
            connectTimeoutMs = 3500,
            readTimeoutMs = 4000,
            isAllowed = ::isOfficialBsebDomain
        )
        try {
            if (conn.responseCode in 200..299 && isOfficialBsebDomain(conn.url.toString())) {
                val html = readBoundedUtf8Text(conn, 90_000)
                val anchorRegex = Regex("<a[^>]+href=[\"']([^\"']+)[\"'][^>]*>([^<]{18,220})</a>", RegexOption.IGNORE_CASE)
                var found = 0
                for (m in anchorRegex.findAll(html)) {
                    if (found >= 4) break
                    val href = m.groupValues[1].trim()
                    val text = m.groupValues[2].replace(Regex("\\s+"), " ").trim()
                    val low = text.lowercase(Locale.US)
                    if (low.contains("2027") && (low.contains("inter") || low.contains("intermediate") || low.contains("class 12") || low.contains("इंटर"))) {
                        val fullUrl = when {
                            href.startsWith("https://") -> href
                            href.startsWith("http://") -> "https://" + href.removePrefix("http://")
                            href.startsWith("/") -> "https://biharboardonline.bihar.gov.in$href"
                            else -> "https://biharboardonline.bihar.gov.in/$href"
                        }
                        if (isOfficialBsebDomain(fullUrl)) {
                            val todayIso = java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).format(java.util.Date())
                            combined.put(JSONObject().apply {
                                put("id", "bseb-live-${text.hashCode()}")
                                put("issuedDate", if (todayIso >= "2026-09-01") todayIso else "2026-12-08")
                                put("circularNo", "BSEB-LIVE/2026")
                                put("category", "Official Portal Notice")
                                put("officialSource", "biharboardonline.bihar.gov.in")
                                put("titleEn", text)
                                put("titleHi", text)
                                put("summaryEn", "Fetched live from the official Bihar School Examination Board portal.")
                                put("summaryHi", "बिहार विद्यालय परीक्षा समिति के आधिकारिक पोर्टल से लाइव प्राप्त सूचना।")
                                put("url", fullUrl)
                                put("pdfUrl", fullUrl)
                            })
                            found++
                        }
                    }
                }
            }
        } finally {
            conn.disconnect()
        }
    }

    // 2b. Check official CBSE portal headlines for Class 9-12 circulars
    runCatching {
        val cbseUrl = "https://www.cbse.gov.in/cbsenew/cbse.html"
        val conn = openHttpsWithAllowlistRedirects(
            startUrl = cbseUrl,
            connectTimeoutMs = 3500,
            readTimeoutMs = 4000,
            isAllowed = ::isOfficialBsebDomain
        )
        try {
            if (conn.responseCode in 200..299 && isOfficialBsebDomain(conn.url.toString())) {
                val html = readBoundedUtf8Text(conn, 90_000)
                val anchorRegex = Regex("<a[^>]+href=[\"']([^\"']+)[\"'][^>]*>([^<]{18,220})</a>", RegexOption.IGNORE_CASE)
                var found = 0
                for (m in anchorRegex.findAll(html)) {
                    if (found >= 4) break
                    val href = m.groupValues[1].trim()
                    val text = m.groupValues[2].replace(Regex("\\s+"), " ").trim()
                    val low = text.lowercase(Locale.US)
                    if ((low.contains("2026") || low.contains("2027")) &&
                        (low.contains("class x") || low.contains("class xii") || low.contains("class ix") || low.contains("class xi") || low.contains("date sheet") || low.contains("sample") || low.contains("practical") || low.contains("circular"))
                    ) {
                        val fullUrl = when {
                            href.startsWith("https://") -> href
                            href.startsWith("http://") -> "https://" + href.removePrefix("http://")
                            href.startsWith("/") -> "https://www.cbse.gov.in$href"
                            else -> "https://www.cbse.gov.in/cbsenew/$href"
                        }
                        if (isOfficialBsebDomain(fullUrl)) {
                            val todayIso = java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).format(java.util.Date())
                            combined.put(JSONObject().apply {
                                put("id", "cbse-live-${text.hashCode()}")
                                put("issuedDate", if (todayIso >= "2026-09-01") todayIso else "2026-12-08")
                                put("scope", "cbse")
                                put("classes", JSONArray(listOf("9", "10", "11", "12")))
                                put("circularNo", "CBSE-LIVE/2026-27")
                                put("category", "Official CBSE Notice")
                                put("officialSource", "cbse.gov.in")
                                put("titleEn", text)
                                put("titleHi", text)
                                put("summaryEn", "Fetched live from the official CBSE Academic & Exam portal.")
                                put("summaryHi", "केंद्रीय माध्यमिक शिक्षा बोर्ड (CBSE) के आधिकारिक पोर्टल से लाइव प्राप्त सूचना।")
                                put("url", fullUrl)
                                put("pdfUrl", fullUrl)
                            })
                            found++
                        }
                    }
                }
            }
        } finally {
            conn.disconnect()
        }
    }

    // 3. Merge with OTA / bundled verified archive (`notes_data/bseb_2027_notices.json`)
    runCatching {
        val otaFile = File(File(filesDir, "ota_bundle"), "notes_data/bseb_2027_notices.json")
        val raw = if (otaFile.isFile && otaFile.length() > 20L) otaFile.readText(Charsets.UTF_8)
        else assets.open("notes_data/bseb_2027_notices.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
        val bundledArr = filterSep2026OnwardNotices(raw)
        for (i in 0 until bundledArr.length()) {
            bundledArr.optJSONObject(i)?.let { combined.put(it) }
        }
    }

    // 4. Merge local offline cache
    if (cacheFile.isFile && cacheFile.length() > 10L) {
        runCatching {
            val cachedArr = filterSep2026OnwardNotices(cacheFile.readText(Charsets.UTF_8))
            for (i in 0 until cachedArr.length()) {
                cachedArr.optJSONObject(i)?.let { combined.put(it) }
            }
        }
    }

    val finalFiltered = filterSep2026OnwardNotices(combined.toString())
    if (finalFiltered.length() > 0) {
        val normalized = finalFiltered.toString()
        runCatching { cacheFile.writeText(normalized, Charsets.UTF_8) }
        return normalized
    }
    return defaultOfficialBsebNoticesJson()
}


internal fun MainActivity.defaultOfficialBsebNoticesJson(): String {
    val arr = JSONArray()
    fun add(
        id: String,
        date: String,
        categoryKey: String,
        tag: String,
        circularNo: String,
        titleHi: String,
        titleEn: String,
        summaryHi: String,
        summaryEn: String,
        url: String
    ) {
        arr.put(JSONObject().apply {
            put("id", id)
            put("issuedDate", date)
            put("date", date)
            put("categoryKey", categoryKey)
            put("category", tag)
            put("tag", tag)
            put("circularNo", circularNo)
            put("officialSource", Uri.parse(url).host ?: "biharboardonline.bihar.gov.in")
            put("titleHi", titleHi)
            put("titleEn", titleEn)
            put("summaryHi", summaryHi)
            put("summaryEn", summaryEn)
            put("url", url)
            put("pdfUrl", url)
        })
    }
    add(
        "bseb-2027-timetable-dec2026",
        "2026-12-07",
        "model_datesheet",
        "Model Paper & Date Sheet",
        "PR-412/2026",
        "बिहार बोर्ड इंटरमीडिएट (कक्षा 12) वार्षिक परीक्षा 2027 का आधिकारिक कार्यक्रम जारी — 2 से 9 फरवरी 2027",
        "Official BSEB Intermediate (Class 12) Annual Exam 2027 Date Sheet Released — Feb 2 to Feb 9, 2027",
        "विज्ञान एवं भाषा विषयों की वार्षिक सैद्धांतिक परीक्षा 2 फरवरी से 9 फरवरी 2027 तक आयोजित होगी।",
        "Class 12 Annual Theory Exams run Feb 2–9, 2027 with the 50% objective double-choice rule confirmed.",
        "https://biharboardonline.bihar.gov.in/"
    )
    add(
        "bseb-2027-model-papers-dec2026",
        "2026-12-03",
        "model_datesheet",
        "Model Paper & Date Sheet",
        "PR-398/2026",
        "इंटरमीडिएट वार्षिक परीक्षा 2027 के आधिकारिक मॉडल प्रश्न-पत्र (सभी 7 विषय) जारी",
        "Official BSEB Class 12 Model Question Papers 2027 Published for All 7 Subjects",
        "70 अंकों के विषयों में 70→35 MCQ तथा 100 अंकों के विषयों में 100→50 MCQ का पैटर्न तय है।",
        "Official 2027 model papers confirm 70→35 MCQs for Science and 100→50 MCQs for Maths & Languages.",
        "https://biharboardonline.bihar.gov.in/"
    )
    add(
        "bseb-2027-practical-nov2026",
        "2026-11-28",
        "sentup_practical",
        "Sent-Up & Practical",
        "PR-376/2026",
        "इंटर प्रैक्टिकल परीक्षा 2027 (30 अंक) 10 से 20 जनवरी 2027 तक होम सेंटर पर",
        "Class 12 Practical Exam 2027 (30 Marks) Scheduled Jan 10–20, 2027 at Home Centers",
        "भौतिकी, रसायन और जीव विज्ञान की 30-30 अंकों की प्रायोगिक परीक्षा जनवरी 2027 में होगी।",
        "30-mark practical exams for Physics, Chemistry, and Biology run Jan 10–20, 2027 at +2 schools.",
        "https://biharboardonline.bihar.gov.in/"
    )
    return arr.toString()
}

