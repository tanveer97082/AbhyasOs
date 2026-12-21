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


internal fun MainActivity.openSettingsScreen() {
    startActivity(Intent(this, SettingsActivity::class.java))
}


internal fun MainActivity.runUiSafely(action: String, block: () -> Unit) {
    try {
        block()
    } catch (ex: Exception) {
        Log.e("MainActivity", "$action failed", ex)
        showActionError("$action could not be completed. Please try again.")
    }
}


internal fun MainActivity.showActionError(message: String) {
    runOnUiThread {
        if (!isFinishing && !isDestroyed) {
            Toast.makeText(this, message, Toast.LENGTH_LONG).show()
        }
    }
}


internal fun MainActivity.setSafeClickListener(view: View, action: String, block: () -> Unit) {
    view.setOnClickListener { runUiSafely(action, block) }
}


internal fun MainActivity.setSafeToggleListener(
    group: MaterialButtonToggleGroup,
    action: String,
    onChange: (checkedId: Int, isChecked: Boolean) -> Unit
) {
    group.addOnButtonCheckedListener { _, checkedId, isChecked ->
        if (isSyncingStudioModal) return@addOnButtonCheckedListener
        runUiSafely(action) { onChange(checkedId, isChecked) }
    }
}


internal fun MainActivity.setSafeSwitchListener(
    button: CompoundButton,
    action: String,
    onChange: (isChecked: Boolean) -> Unit
) {
    button.setOnCheckedChangeListener { _, isChecked ->
        if (isSyncingStudioModal) return@setOnCheckedChangeListener
        runUiSafely(action) { onChange(isChecked) }
    }
}


internal fun MainActivity.resolveCustomAccentOrNull(): Int? {
    val hex = AppPreferences.getCustomAccentHex(this)
    if (hex.isBlank()) return null
    return runCatching { Color.parseColor(hex) }.getOrNull()
}


internal fun MainActivity.applyLiveThemeToUi(pushToWebViews: Boolean = true) {
    val themeKey = AppPreferences.getResolvedThemeKey(this)
    val pal = resolveNativeThemePalette()
    val topBarBg = pal.topBarBg
    val surfaceBg = pal.surfaceBg
    val panelBg = pal.panelBg
    val inputBg = pal.inputBg
    val borderColor = pal.borderColor
    val primaryInk = pal.primaryInk
    val secondaryInk = pal.secondaryInk
    val accentColor = pal.accentColor
    val brandSolid = pal.brandSolid

    binding.topAppBar.btnQuickThemeToggle.text = when (themeKey) {
        "editorial" -> "📜"
        "sepia" -> "📖"
        "midnight", "navy" -> "🌑"
        "cyber", "high-contrast" -> "⚡"
        "eye-shield" -> "🛡️"
        "abhyas-dark", "amoled", "forest" -> "✦"
        else -> "☀️"
    }

    val isLightTopBar = isLightColorInt(topBarBg)
    val topBarInk = if (isLightTopBar) primaryInk else Color.WHITE
    val chipBg = if (isLightTopBar) inputBg else Color.parseColor("#28FFFFFF")
    val chipBorder = if (isLightTopBar) borderColor else Color.parseColor("#66FFFFFF")
    val xpBg = if (isLightTopBar) Color.parseColor("#FEF3C7") else Color.parseColor("#40F59E0B")
    val xpInk = if (isLightTopBar) Color.parseColor("#92400E") else Color.WHITE
    val xpBorder = if (isLightTopBar) Color.parseColor("#FCD34D") else Color.parseColor("#99FACC15")

    binding.topAppBar.root.setBackgroundColor(topBarBg)
    binding.topAppBar.btnOpenNavDrawer.setTextColor(topBarInk)
    binding.topAppBar.tvTopBarTitle.setTextColor(topBarInk)
    listOf(binding.topAppBar.btnTopBarTarget, binding.topAppBar.btnTopBarStreak, binding.topAppBar.btnTopBarLeaderboard, binding.topAppBar.btnTopBarGoogleAuth).forEach { chip ->
        chip.backgroundTintList = ColorStateList.valueOf(chipBg)
        chip.setTextColor(topBarInk)
        chip.strokeColor = ColorStateList.valueOf(chipBorder)
    }
    binding.topAppBar.btnTopBarXp.backgroundTintList = ColorStateList.valueOf(xpBg)
    binding.topAppBar.btnTopBarXp.setTextColor(xpInk)
    binding.topAppBar.btnTopBarXp.strokeColor = ColorStateList.valueOf(xpBorder)

    binding.rootContainer.setBackgroundColor(surfaceBg)

    // Notes / E-Books Mode Switch Bar & E-Books Views
    binding.notesModeSwitchBar.setBackgroundColor(panelBg)
    binding.notesModeSwitchDivider.setBackgroundColor(borderColor)
    styleNotesModeSwitchButtons(brandSolid, primaryInk, borderColor)
    listOf(
        binding.btnNotesQuickNotices,
        binding.btnNotesQuickSettings,
        binding.notesUnitsBrowser.btnUnitsQuickNotices,
        binding.notesUnitsBrowser.btnUnitsQuickSettings,
        binding.ebooksSubpageView.btnEbooksQuickNotices,
        binding.ebooksSubpageView.btnEbooksQuickSettings
    ).forEach { btn ->
        btn.setTextColor(primaryInk)
        btn.strokeColor = ColorStateList.valueOf(borderColor)
    }
    binding.ebooksSubjectsView.root.setBackgroundColor(surfaceBg)
    binding.ebooksSubjectsView.tvEbooksLandingTitle.setTextColor(primaryInk)
    binding.ebooksSubjectsView.tvEbooksLandingSub.setTextColor(secondaryInk)
    binding.ebooksSubpageView.root.setBackgroundColor(surfaceBg)
    binding.ebooksSubpageView.ebooksSubpageHeader.setBackgroundColor(panelBg)
    binding.ebooksSubpageView.ebooksSubpageDivider.setBackgroundColor(borderColor)
    binding.ebooksSubpageView.btnEbooksSubpageBack.setTextColor(primaryInk)
    binding.ebooksSubpageView.btnEbooksSubpageBack.strokeColor = ColorStateList.valueOf(borderColor)
    binding.ebooksSubpageView.tvEbooksSubpageTitle.setTextColor(primaryInk)

    // Notes Level 1: Subjects Landing
    binding.notesSubjectsLanding.root.setBackgroundColor(surfaceBg)
    binding.notesSubjectsLanding.tvNotesLandingTitle.setTextColor(primaryInk)
    binding.notesSubjectsLanding.tvNotesLandingSub.setTextColor(secondaryInk)

    // Notes Level 2: Units Browser
    binding.notesUnitsBrowser.root.setBackgroundColor(surfaceBg)
    binding.notesUnitsBrowser.notesUnitsTopBar.setBackgroundColor(panelBg)
    binding.notesUnitsBrowser.notesUnitsDivider.setBackgroundColor(borderColor)
    binding.notesUnitsBrowser.tvNotesUnitsSubjectTitle.setTextColor(primaryInk)
    binding.notesUnitsBrowser.btnNotesBackToSubjects.setTextColor(primaryInk)
    binding.notesUnitsBrowser.btnNotesBackToSubjects.strokeColor = ColorStateList.valueOf(borderColor)
    binding.notesUnitsBrowser.btnOpenMultiChapterPicker.setTextColor(accentColor)
    binding.notesUnitsBrowser.btnOpenMultiChapterPicker.strokeColor = ColorStateList.valueOf(accentColor)
    binding.notesUnitsBrowser.btnOpenFullBook.backgroundTintList = ColorStateList.valueOf(brandSolid)

    // Notes Level 3: Reader Control Bar & Reading Controls
    binding.notesReaderStage.notesReaderControlBar.setBackgroundColor(panelBg)
    binding.notesReaderStage.notesControlDivider.setBackgroundColor(borderColor)
    binding.notesReaderStage.btnNotesBackToUnits.setTextColor(primaryInk)
    binding.notesReaderStage.btnNotesBackToUnits.strokeColor = ColorStateList.valueOf(borderColor)
    binding.notesReaderStage.btnToggleFullScreen.setTextColor(primaryInk)
    binding.notesReaderStage.btnToggleFullScreen.strokeColor = ColorStateList.valueOf(borderColor)
    val pickerRadius = 10f * resources.displayMetrics.density
    val pickerStroke = (1f * resources.displayMetrics.density).toInt().coerceAtLeast(1)
    binding.notesReaderStage.btnChapterUnitPicker.background = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = pickerRadius
        setColor(inputBg)
        setStroke(pickerStroke, borderColor)
    }
    binding.notesReaderStage.tvActiveChapterUnitLabel.setTextColor(primaryInk)
    binding.notesReaderStage.tvChapterPickerChevron.setTextColor(accentColor)

    binding.notesReaderStage.notesReadingControlsBar.setBackgroundColor(inputBg)
    binding.notesReaderStage.tvQuickFontVal.setTextColor(primaryInk)
    listOf(
        binding.notesReaderStage.btnQuickFontMinus,
        binding.notesReaderStage.btnQuickFontPlus,
        binding.notesReaderStage.btnQuickFontStyle,
        binding.notesReaderStage.btnQuickLineSpacing,
        binding.notesReaderStage.btnQuickPyqFilter,
        binding.notesReaderStage.btnQuickSections
    ).forEach { btn ->
        btn.setTextColor(primaryInk)
        btn.strokeColor = ColorStateList.valueOf(borderColor)
    }
    binding.notesReaderStage.btnToggleReadingControls.setTextColor(accentColor)
    binding.notesReaderStage.btnToggleReadingControls.strokeColor = ColorStateList.valueOf(accentColor)

    binding.notesReaderStage.chapterSearchBar.setBackgroundColor(inputBg)
    binding.notesReaderStage.etChapterSearchInput.setTextColor(primaryInk)
    binding.notesReaderStage.etChapterSearchInput.setHintTextColor(secondaryInk)
    binding.notesReaderStage.tvSearchMatchCount.setTextColor(secondaryInk)
    listOf(binding.notesReaderStage.btnSearchPrev, binding.notesReaderStage.btnSearchNext, binding.notesReaderStage.btnSearchClose).forEach {
        it.setTextColor(primaryInk)
    }

    listOf(
        binding.notesReaderStage.btnJumpTheory,
        binding.notesReaderStage.btnJumpTables,
        binding.notesReaderStage.btnJumpPyqs,
        binding.notesReaderStage.btnToggleChapterSearch,
        binding.notesReaderStage.btnCompleteChapter,
        binding.notesReaderStage.btnBookmarkChapter
    ).forEach { btn ->
        btn.setTextColor(primaryInk)
        btn.strokeColor = ColorStateList.valueOf(borderColor)
    }
    binding.notesReaderStage.btnOpenPrintStudio.backgroundTintList = ColorStateList.valueOf(brandSolid)
    binding.notesReaderStage.btnQuickSharePdf.setTextColor(accentColor)
    binding.notesReaderStage.btnQuickSharePdf.strokeColor = ColorStateList.valueOf(accentColor)
    binding.notesReaderStage.btnExitFullScreen.backgroundTintList = ColorStateList.valueOf(brandSolid)

    renderNotesSubjectsLanding()
    if (notesLevel == NotesLevel.UNITS) {
        renderNotesUnitsBrowser()
    }
    if (notesMode == NotesMode.EBOOKS) {
        if (activeEbookSubjectId != null) renderEbooksChaptersSubpage()
        else renderEbooksSubjectsLanding()
    }
    updateBookmarkButtonUi()
    updateCompleteChapterButtonUi()
    updateTopBarVisibility()

    binding.bottomNav.setBackgroundColor(panelBg)
    val navIconColors = ColorStateList(
        arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
        intArrayOf(accentColor, secondaryInk)
    )
    binding.bottomNav.itemIconTintList = navIconColors
    binding.bottomNav.itemTextColor = navIconColors

    // Instant system bars synchronization across all 6 themes (no Activity recreate flicker)
    if (liveExamStatusBarOverride == null) {
        @Suppress("DEPRECATION")
        run {
            window.statusBarColor = topBarBg
            window.navigationBarColor = panelBg
        }
        WindowInsetsControllerCompat(window, binding.rootContainer).apply {
            isAppearanceLightStatusBars = isLightTopBar
            isAppearanceLightNavigationBars = isLightColorInt(panelBg)
        }
    }

    val portalZoom = (AppPreferences.getUiScale(this) * 100f).toInt().coerceIn(85, 130)
    listOf(binding.dashboardWebView, binding.revisionWebView, binding.testsWebView).forEach { wv ->
        wv.setBackgroundColor(surfaceBg)
        runCatching { wv.settings.textZoom = portalZoom }
    }
    // notesWebView ALWAYS stays pure white #FFFFFF and 100% zoom for A4 print fidelity
    binding.notesReaderStage.notesWebView.setBackgroundColor(Color.WHITE)

    if (pushToWebViews) {
        pushNativeStateToWebViews()
    }
    FloatingAiTutorService.refreshThemeIfRunning(this)
}

@SuppressLint("SetJavaScriptEnabled", "SetTextI18n")
internal fun MainActivity.setupTopBar() {
    applyMediumLocalizationToChrome()
    setSafeClickListener(binding.topAppBar.btnOpenNavDrawer, "Open Navigation Drawer") {
        showNavigationDrawerDialog()
    }
    setSafeClickListener(binding.topAppBar.btnOpenNotices, "Open Official Board Notices") {
        showOfficialBsebNoticesDrawer()
    }
    val themeAllowed = AppPreferences.isFeatureEnabledCached(this, "theme_picker")
    binding.topAppBar.btnQuickThemeToggle.visibility = if (themeAllowed) View.VISIBLE else View.GONE
    setSafeClickListener(binding.topAppBar.btnQuickThemeToggle, "Switch Reading Theme") {
        if (!AppPreferences.isFeatureEnabledCached(this, "theme_picker")) return@setSafeClickListener
        val allowedCycle = AppPreferences.getAllowedThemesCached(this).filter { it != AppThemeMode.SYSTEM }
        val next = if (allowedCycle.isNotEmpty()) {
            val cur = AppPreferences.getThemeMode(this)
            val idx = allowedCycle.indexOf(cur)
            val chosen = allowedCycle[(idx + 1) % allowedCycle.size]
            AppPreferences.setThemeMode(this, chosen)
            chosen
        } else {
            AppPreferences.cycleStudyReadingTheme(this)
        }
        applyLiveThemeToUi()
        val isEn = printState.studyMedium == StudyMedium.ENGLISH
        val msg = when (next) {
            AppThemeMode.EDITORIAL -> if (isEn) "📜 Editorial Paper" else "📜 एडिटोरियल पेपर थीम"
            AppThemeMode.SEPIA -> if (isEn) "📖 Warm Sepia" else "📖 वॉर्म सेपिया थीम"
            AppThemeMode.MIDNIGHT -> if (isEn) "🌑 Midnight Slate" else "🌑 मिडनाइट स्लेट थीम"
            AppThemeMode.CYBER -> if (isEn) "⚡ Cyber High-Contrast" else "⚡ साइबर हाई-कंट्रास्ट"
            AppThemeMode.EYE_SHIELD -> if (isEn) "🛡️ Amber Eye-Shield" else "🛡️ एम्बर आई-शील्ड"
            AppThemeMode.AMOLED_DARK -> if (isEn) "✦ AbhyasOS Obsidian Dark" else "✦ AbhyasOS ऑब्सीडियन डार्क"
            else -> if (isEn) "☀️ AbhyasOS Studio Light" else "☀️ AbhyasOS स्टूडियो लाइट"
        }
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
    }
    setSafeClickListener(binding.topAppBar.btnToggleFloatingAi, "Toggle Floating AI Explainer") {
        handleToggleFloatingAiTutor("")
    }
    setSafeClickListener(binding.topAppBar.btnTopBarTarget, "Open Daily Target Setup") {
        if (binding.bottomNav.selectedItemId != R.id.nav_dashboard) {
            binding.bottomNav.selectedItemId = R.id.nav_dashboard
        }
        if (dashboardWebViewReady) {
            binding.dashboardWebView.evaluateJavascript(
                "if (window.openTargetSetupModal) window.openTargetSetupModal();",
                null
            )
        }
    }
    setSafeClickListener(binding.topAppBar.btnTopBarStreak, "Open Study Streak Breakdown") {
        if (binding.bottomNav.selectedItemId != R.id.nav_dashboard) {
            binding.bottomNav.selectedItemId = R.id.nav_dashboard
        }
        if (dashboardWebViewReady) {
            binding.dashboardWebView.evaluateJavascript(
                "if (window.openStreakBreakdownModal) window.openStreakBreakdownModal();",
                null
            )
        }
    }
    setSafeClickListener(binding.topAppBar.btnTopBarXp, "Open Study XP Breakdown") {
        if (binding.bottomNav.selectedItemId != R.id.nav_dashboard) {
            binding.bottomNav.selectedItemId = R.id.nav_dashboard
        }
        if (dashboardWebViewReady) {
            binding.dashboardWebView.evaluateJavascript(
                "if (window.openXpBreakdownModal) window.openXpBreakdownModal();",
                null
            )
        }
    }
    setSafeClickListener(binding.topAppBar.btnTopBarLeaderboard, "Open All-Bihar Leaderboard") {
        if (binding.bottomNav.selectedItemId != R.id.nav_dashboard) {
            binding.bottomNav.selectedItemId = R.id.nav_dashboard
        }
        if (dashboardWebViewReady) {
            binding.dashboardWebView.evaluateJavascript(
                "if (window.openLeaderboardModal) window.openLeaderboardModal();",
                null
            )
        }
    }
    setSafeClickListener(binding.topAppBar.btnTopBarGoogleAuth, "Google Sign-In") {
        handleGoogleAuthTopBarTap()
    }
    refreshGoogleAuthTopBarChip()
    setSafeClickListener(binding.topAppBar.btnOpenSettings, "Open Settings") {
        openSettingsScreen()
    }
    refreshTopBarStreakBadge()
    refreshTopBarTargetBadge(0, 3)
    binding.topAppBar.btnTopBarXp.text = "⭐ 0 XP"
    val installBannerClick: () -> Unit = {
        val ready = GitHubUpdater.getDownloadedReadyApk(this)
        if (ready != null) {
            launchReadyApkInstall(ready.first)
        } else {
            refreshUpdateReadyBanner()
        }
    }
    setSafeClickListener(binding.updateReadyBanner.btnBannerInstallUpdate, "Install ready update", installBannerClick)
    setSafeClickListener(binding.updateReadyBanner.root, "Install ready update", installBannerClick)
    refreshUpdateReadyBanner()
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.refreshTopBarStreakBadge() {
    val streak = try {
        val obj = JSONObject(AppPreferences.getAnalyticsJson(this))
        obj.optInt("streakDays", 1).coerceAtLeast(1)
    } catch (_: Exception) {
        1
    }
    binding.topAppBar.btnTopBarStreak.text = "🔥 ${streak}d"
}


internal fun MainActivity.refreshTopBarTargetBadge(done: Int, total: Int) {
    val safeTotal = total.coerceAtLeast(1)
    val safeDone = done.coerceIn(0, safeTotal)
    binding.topAppBar.btnTopBarTarget.text = if (safeDone >= safeTotal) "🎯 ✓" else "🎯 ${safeDone}/${safeTotal}"
}


internal fun MainActivity.refreshGoogleAuthTopBarChip() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        val user = GoogleSignInManager.currentUser(this)
        binding.topAppBar.btnTopBarGoogleAuth.text = when {
            user == null -> "G"
            GoogleSignInManager.isAdmin(this) -> "👑"
            else -> "✓"
        }
        binding.topAppBar.btnTopBarGoogleAuth.contentDescription =
            user?.email?.ifBlank { "Google account" } ?: "Sign in with Google"
    }
}


internal fun MainActivity.handleGoogleAuthTopBarTap() {
    if (dashboardWebViewReady) {
        if (activeTabId != R.id.nav_dashboard) {
            binding.bottomNav.selectedItemId = R.id.nav_dashboard
        }
        binding.dashboardWebView.evaluateJavascript(
            "if (window.openPortalAccountModal) window.openPortalAccountModal();",
            null
        )
        return
    }
    showStudentProfileDialog()
}


internal fun MainActivity.shareInstalledApkFromMain() {
    val hostActivity = this
    Toast.makeText(
        this,
        if (printState.studyMedium == StudyMedium.ENGLISH) "Preparing APK to share..." else "शेयर करने के लिए APK तैयार हो रहा है...",
        Toast.LENGTH_SHORT
    ).show()
    lifecycleScope.launch {
        try {
            val apkFile = ApkShareHelper.prepareInstalledApk(hostActivity)
            if (!isFinishing && !isDestroyed) {
                ApkShareHelper.launchApkShareChooser(hostActivity, apkFile)
            }
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e("MainActivity", "Could not share installed APK", ex)
            if (!isFinishing && !isDestroyed) {
                showActionError("Could not share APK: ${ex.localizedMessage ?: "Unknown error"}")
            }
        }
    }
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.applyMediumLocalizationToChrome() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val displayUserName = AppPreferences.getStudentName(this).trim()
        .ifBlank { "Student" }
    val firstName = displayUserName.split(Regex("\\s+")).firstOrNull()?.takeIf { it.isNotBlank() } ?: "Student"
    val hour = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY)
    val greeting = if (isEn) {
        when {
            hour < 12 -> "Good Morning"
            hour < 17 -> "Good Afternoon"
            else -> "Good Evening"
        }
    } else {
        when {
            hour < 12 -> "सुप्रभात"
            hour < 17 -> "नमस्कार"
            else -> "शुभ संध्या"
        }
    }
    val studentChrome = isStudentChromeVisible()
    val roleLabelPrefix = if (!studentChrome) {
        when (GoogleSignInManager.getResolvedUserRole(this).trim().lowercase(Locale.US)) {
            "owner" -> "👑 Owner"
            "admin" -> "🛡️ Admin"
            "tutor" -> "👨‍🏫 Tutor"
            "mentor" -> "🧭 Mentor"
            "tester" -> "🧪 QA"
            else -> "🛡️ Staff"
        }
    } else ""
    binding.topAppBar.tvTopBarTitle.text = if (roleLabelPrefix.isNotBlank()) {
        "$roleLabelPrefix · $firstName"
    } else {
        "$greeting, $firstName"
    }
    binding.bottomNav.menu.findItem(R.id.nav_dashboard)?.title = if (isEn) "Dashboard" else "डैशबोर्ड"
    binding.bottomNav.menu.findItem(R.id.nav_notes)?.title = if (isEn) "Notes & E-Books" else "नोट्स व ई-बुक"
    binding.bottomNav.menu.findItem(R.id.nav_revision)?.title = if (isEn) "Revision" else "रिवीज़न"
    binding.bottomNav.menu.findItem(R.id.nav_tests)?.title = if (isEn) "Tests" else "टेस्ट व सेट्स"

    binding.btnNotesModeA4.text = if (isEn) "📝 A4 Chapter Notes" else "📝 A4 चैप्टर नोट्स"
    binding.btnNotesModeEbooks.text = if (isEn) "📚 NCERT / BSEB E-Books" else "📚 NCERT / BSEB ई-बुक"
    binding.ebooksSubjectsView.tvEbooksLandingTitle.text = if (isEn) "NCERT / BSEB E-Books" else "NCERT / BSEB ई-बुक"
    binding.ebooksSubjectsView.tvEbooksLandingSub.text = if (isEn) {
        "Official NCERT chapters + BSEB rationalized syllabus chapters saved offline."
    } else {
        "आधिकारिक NCERT अध्याय + बिहार बोर्ड पाठ्यक्रम के सभी अध्याय (ऑफ़लाइन PDF)।"
    }

    binding.notesSubjectsLanding.tvNotesLandingTitle.text = if (isEn) "A4 Notes & PDF Studio" else "A4 नोट्स और PDF स्टूडियो"
    binding.notesSubjectsLanding.tvNotesLandingSub.text = if (isEn) {
        "Choose a subject to explore units and open clean A4 study sheets."
    } else {
        "इकाइयाँ और अध्याय देखने के लिए कोई विषय चुनें।"
    }
    binding.notesUnitsBrowser.btnNotesBackToSubjects.text = "‹"
    binding.notesUnitsBrowser.btnOpenMultiChapterPicker.text = if (isEn) "🎯 Custom Study" else "🎯 कस्टम अध्ययन"
    binding.notesUnitsBrowser.btnOpenFullBook.text = if (isEn) "📄 PDF Builder" else "📄 PDF स्टूडियो"
    binding.notesReaderStage.btnToggleReadingControls.text = if (isEn) "📖 Reading Controls" else "📖 पठन नियंत्रण"
    binding.notesReaderStage.btnOpenPrintStudio.text = if (isEn) "🖨️ Print Studio" else "🖨️ प्रिंट स्टूडियो"
    binding.notesReaderStage.btnQuickDownloadPdf.text = if (isEn) "📥 PDF" else "📥 PDF"
    binding.notesReaderStage.btnQuickSharePdf.text = if (isEn) "📤 Share" else "📤 शेयर"
    binding.updateReadyBanner.btnBannerInstallUpdate.text = if (isEn) "Install" else "इंस्टॉल"
    binding.notesReaderStage.btnJumpTheory.text = if (isEn) "Theory" else "थ्योरी"
    binding.notesReaderStage.btnJumpTables.text = if (isEn) "Tables & SVGs" else "सारणी व चित्र"
    binding.notesReaderStage.btnJumpPyqs.text = if (isEn) "2011–2026 PYQs" else "2011–2026 PYQ"
    binding.notesReaderStage.btnToggleChapterSearch.text = if (isEn) "🔍 Search" else "🔍 खोजें"
    binding.notesReaderStage.btnNotesBackToUnits.text = "‹"
    binding.notesReaderStage.btnToggleFullScreen.text = if (isEn) "⛶ Full Screen" else "⛶ फ़ुल स्क्रीन"
    binding.notesReaderStage.btnToggleNotesToolsDrawer.visibility = View.GONE
    binding.notesReaderStage.notesToolsDrawer.visibility = View.GONE
    refreshTopBarStreakBadge()
    binding.notesReaderStage.etChapterSearchInput.hint = if (isEn) "Search inside chapter..." else "अध्याय में खोजें..."
    binding.notesReaderStage.btnExitFullScreen.text = if (isEn) "✕ Exit Full Screen" else "✕ फुल स्क्रीन बंद करें"
    syncQuickReadingControlsUi()
    }
}


internal fun MainActivity.updateNotesTabModeVisibility() {
    val isEbooks = notesMode == NotesMode.EBOOKS
    val showModeBar = (!isEbooks && notesLevel == NotesLevel.SUBJECTS) || (isEbooks && activeEbookSubjectId == null)
    binding.notesModeSwitchBar.visibility = if (showModeBar) View.VISIBLE else View.GONE
    binding.notesModeSwitchDivider.visibility = if (showModeBar) View.VISIBLE else View.GONE

    binding.notesSubjectsLanding.root.visibility = if (!isEbooks && notesLevel == NotesLevel.SUBJECTS) View.VISIBLE else View.GONE
    binding.notesUnitsBrowser.root.visibility = if (!isEbooks && notesLevel == NotesLevel.UNITS) View.VISIBLE else View.GONE
    binding.notesReaderStage.root.visibility = if (!isEbooks && notesLevel == NotesLevel.READER) View.VISIBLE else View.GONE
    binding.ebooksSubjectsView.root.visibility = if (isEbooks && activeEbookSubjectId == null) View.VISIBLE else View.GONE
    binding.ebooksSubpageView.root.visibility = if (isEbooks && activeEbookSubjectId != null) View.VISIBLE else View.GONE
}


internal fun MainActivity.setNotesMode(mode: NotesMode) {
    notesMode = mode
    if (mode == NotesMode.EBOOKS) {
        activeEbookSubjectId = null
        renderEbooksSubjectsLanding()
    } else {
        showNotesLevel(notesLevel)
    }
    updateNotesTabModeVisibility()
    applyLiveThemeToUi()
}


internal fun MainActivity.openEbooksSubjectSubpage(subjectId: String?) {
    activeEbookSubjectId = subjectId
    updateNotesTabModeVisibility()
    if (subjectId != null) {
        renderEbooksChaptersSubpage()
    } else {
        renderEbooksSubjectsLanding()
    }
}


internal fun MainActivity.showNotesLevel(level: NotesLevel) {
    if (level != NotesLevel.READER && isFullScreenReading) {
        toggleFullScreenReadingMode(false)
    }
    notesLevel = level
    updateNotesTabModeVisibility()

    when (level) {
        NotesLevel.SUBJECTS -> renderNotesSubjectsLanding()
        NotesLevel.UNITS -> renderNotesUnitsBrowser()
        NotesLevel.READER -> {
            updateChapterUnitPickerLabel()
            updateBookmarkButtonUi()
            updateCompleteChapterButtonUi()
            syncQuickReadingControlsUi()
        }
    }
}


internal fun MainActivity.isStudentChromeVisible(): Boolean {
    portalStudentChromeOverride?.let { return it }
    val user = GoogleSignInManager.currentUser(this) ?: return true
    val role = GoogleSignInManager.getResolvedUserRole(this).trim().lowercase(Locale.US)
    return role == "student" || role == "topper"
}


internal fun MainActivity.updateTopBarVisibility() {
    val studentChrome = isStudentChromeVisible()
    val showTopBar = activeTabId == R.id.nav_dashboard && !isFullScreenReading && !isExamModeActive
    binding.topAppBar.root.visibility = if (showTopBar) View.VISIBLE else View.GONE
    val studentBadgesVis = if (showTopBar && studentChrome) View.VISIBLE else View.GONE
    binding.topAppBar.btnTopBarTarget.visibility = studentBadgesVis
    binding.topAppBar.btnTopBarStreak.visibility = studentBadgesVis
    binding.topAppBar.btnTopBarXp.visibility = studentBadgesVis
    binding.topAppBar.btnTopBarLeaderboard.visibility = studentBadgesVis
    binding.bottomNav.visibility = if (isExamModeActive || isFullScreenReading || !studentChrome) View.GONE else View.VISIBLE
    val minExamTopPad = if (isExamModeActive) (8 * resources.displayMetrics.density).roundToInt() else 0
    val topPad = if (showTopBar || isFullScreenReading) 0 else maxOf(lastStatusBarTopInset, minExamTopPad)
    binding.tabContentContainer.setPadding(0, topPad, 0, 0)
    val pal = resolveNativeThemePalette()
    val isNotesReaderPaper = activeTabId == R.id.nav_notes && notesMode == NotesMode.A4_NOTES && notesLevel == NotesLevel.READER
    val defaultStatusColor = when {
        isNotesReaderPaper -> Color.WHITE
        showTopBar -> pal.topBarBg
        else -> pal.surfaceBg
    }
    val statusBarColor = if (isExamModeActive) (liveExamStatusBarOverride ?: defaultStatusColor) else defaultStatusColor
    val navBarColor = if (isExamModeActive) (liveExamStatusBarOverride ?: pal.surfaceBg) else pal.surfaceBg
    val lightStatus = if (isExamModeActive) {
        liveExamLightBarsOverride ?: isLightColorInt(statusBarColor)
    } else {
        isLightColorInt(statusBarColor)
    }
    val lightNav = if (isExamModeActive) {
        liveExamLightBarsOverride ?: !pal.isDark
    } else {
        !pal.isDark
    }
    @Suppress("DEPRECATION")
    run {
        window.statusBarColor = statusBarColor
        window.navigationBarColor = navBarColor
    }
    WindowInsetsControllerCompat(window, binding.rootContainer).apply {
        isAppearanceLightStatusBars = lightStatus
        isAppearanceLightNavigationBars = lightNav
    }
}


internal fun MainActivity.startNativeVoiceDictation(callbackId: String, langCode: String) {
    val safeLang = langCode.trim().ifBlank { "hi-IN" }
    if (!SpeechRecognizer.isRecognitionAvailable(this)) {
        broadcastJsEvent(
            "if (window.onNativeVoiceDictationState) window.onNativeVoiceDictationState(${JSONObject.quote(callbackId)}, 'error', 'Speech recognition not available on this device');"
        )
        return
    }
    val granted = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    if (!granted) {
        pendingVoiceCallbackId = callbackId
        pendingVoiceLangCode = safeLang
        audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        return
    }
    launchNativeSpeechRecognizer(callbackId, safeLang)
}


internal fun MainActivity.launchNativeSpeechRecognizer(callbackId: String, langCode: String) {
    stopNativeVoiceDictation(notifyJs = false)
    activeVoiceCallbackId = callbackId
    isVoiceListening = true
    try {
        val recognizer = SpeechRecognizer.createSpeechRecognizer(this)
        speechRecognizer = recognizer
        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                broadcastJsEvent(
                    "if (window.onNativeVoiceDictationState) window.onNativeVoiceDictationState(${JSONObject.quote(callbackId)}, 'listening', '');"
                )
            }

            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}

            override fun onError(error: Int) {
                val msg = when (error) {
                    SpeechRecognizer.ERROR_AUDIO -> "Audio recording error"
                    SpeechRecognizer.ERROR_NO_MATCH -> "No speech recognized — try speaking clearly"
                    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech heard"
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission required"
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Voice engine needs network or offline language pack"
                    else -> "Voice dictation stopped"
                }
                isVoiceListening = false
                runCatching { speechRecognizer?.destroy() }
                speechRecognizer = null
                broadcastJsEvent(
                    "if (window.onNativeVoiceDictationState) window.onNativeVoiceDictationState(${JSONObject.quote(callbackId)}, 'error', ${JSONObject.quote(msg)});"
                )
            }

            override fun onResults(results: Bundle?) {
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val best = matches?.firstOrNull()?.trim().orEmpty()
                isVoiceListening = false
                runCatching { speechRecognizer?.destroy() }
                speechRecognizer = null
                if (best.isNotEmpty()) {
                    broadcastJsEvent(
                        "if (window.onNativeVoiceDictationResult) window.onNativeVoiceDictationResult(${JSONObject.quote(callbackId)}, ${JSONObject.quote(best)}, true);"
                    )
                    val payload = JSONObject().apply {
                        put("callbackId", callbackId)
                        put("transcript", best)
                        put("isFinal", true)
                    }.toString()
                    dispatchNativeBridgeEvent("VOICE_RESULT", payload)
                }
                broadcastJsEvent(
                    "if (window.onNativeVoiceDictationState) window.onNativeVoiceDictationState(${JSONObject.quote(callbackId)}, 'stopped', '');"
                )
            }

            override fun onPartialResults(partialResults: Bundle?) {
                val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val partial = matches?.firstOrNull()?.trim().orEmpty()
                if (partial.isNotEmpty()) {
                    broadcastJsEvent(
                        "if (window.onNativeVoiceDictationResult) window.onNativeVoiceDictationResult(${JSONObject.quote(callbackId)}, ${JSONObject.quote(partial)}, false);"
                    )
                    val payload = JSONObject().apply {
                        put("callbackId", callbackId)
                        put("transcript", partial)
                        put("isFinal", false)
                    }.toString()
                    dispatchNativeBridgeEvent("VOICE_PARTIAL", payload)
                }
            }

            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, langCode)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, langCode)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
        }
        recognizer.startListening(intent)
    } catch (ex: Exception) {
        Log.w("MainActivity", "SpeechRecognizer failed", ex)
        isVoiceListening = false
        broadcastJsEvent(
            "if (window.onNativeVoiceDictationState) window.onNativeVoiceDictationState(${JSONObject.quote(callbackId)}, 'error', 'Unable to start voice dictation');"
        )
    }
}


internal fun MainActivity.stopNativeVoiceDictation(notifyJs: Boolean = true) {
    val prevCb = activeVoiceCallbackId
    isVoiceListening = false
    activeVoiceCallbackId = ""
    speechRecognizer?.let { rec ->
        runCatching { rec.stopListening() }
        runCatching { rec.cancel() }
        runCatching { rec.destroy() }
    }
    speechRecognizer = null
    if (notifyJs && prevCb.isNotBlank()) {
        broadcastJsEvent(
            "if (window.onNativeVoiceDictationState) window.onNativeVoiceDictationState(${JSONObject.quote(prevCb)}, 'stopped', '');"
        )
    }
}


internal fun MainActivity.toggleFullScreenReadingMode(enabled: Boolean) {
    isFullScreenReading = enabled
    updateTopBarVisibility()
    binding.bottomNav.visibility = if (enabled || isExamModeActive || !isStudentChromeVisible()) View.GONE else View.VISIBLE
    binding.notesReaderStage.notesReaderControlBar.visibility = if (enabled) View.GONE else View.VISIBLE
    binding.notesReaderStage.notesControlDivider.visibility = if (enabled) View.GONE else View.VISIBLE
    binding.notesReaderStage.btnExitFullScreen.visibility = if (enabled) View.VISIBLE else View.GONE
}


internal fun MainActivity.setupBottomNavigation() {
    binding.bottomNav.isItemActiveIndicatorEnabled = false
    binding.bottomNav.selectedItemId = R.id.nav_dashboard
    binding.bottomNav.setOnItemSelectedListener { item ->
        if (isProgrammaticTabSelect || item.itemId == activeTabId) return@setOnItemSelectedListener true
        try {
            switchTab(item.itemId)
            true
        } catch (ex: Exception) {
            Log.e("MainActivity", "Unable to switch tabs", ex)
            showActionError("This section could not be opened.")
            false
        }
    }
}


internal fun MainActivity.setupBackHandler() {
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
            when {
                isExamModeActive -> {
                    binding.testsWebView.evaluateJavascript(
                        "if (window.onNativeExamBackPressed) window.onNativeExamBackPressed();",
                        null
                    )
                }
                isFullScreenReading -> toggleFullScreenReadingMode(false)
                binding.notesReaderStage.chapterSearchBar.visibility == View.VISIBLE -> closeChapterSearchBar()
                activeTabId == R.id.nav_notes && notesMode == NotesMode.EBOOKS && activeEbookSubjectId != null -> openEbooksSubjectSubpage(null)
                activeTabId == R.id.nav_notes && notesMode == NotesMode.A4_NOTES && notesLevel == NotesLevel.READER -> showNotesLevel(NotesLevel.UNITS)
                activeTabId == R.id.nav_notes && notesMode == NotesMode.A4_NOTES && notesLevel == NotesLevel.UNITS -> showNotesLevel(NotesLevel.SUBJECTS)
                activeTabId == R.id.nav_tests -> {
                    val handleExitToDashboard = {
                        if (isDirectExamFromDashboard) {
                            isDirectExamFromDashboard = false
                            binding.testsWebView.evaluateJavascript(
                                "if (window.onNativeDirectExamExit) window.onNativeDirectExamExit();",
                                null
                            )
                        }
                        binding.bottomNav.selectedItemId = R.id.nav_dashboard
                    }
                    if (testsWebViewReady) {
                        binding.testsWebView.evaluateJavascript(
                            "(function(){ return (typeof window.onNativeTestsBackPressed === 'function') ? !!window.onNativeTestsBackPressed() : false; })();"
                        ) { res ->
                            if (res != "true" && !isFinishing && !isDestroyed) {
                                handleExitToDashboard()
                            }
                        }
                    } else {
                        handleExitToDashboard()
                    }
                }
                activeTabId != R.id.nav_dashboard -> binding.bottomNav.selectedItemId = R.id.nav_dashboard
                else -> finish()
            }
        }
    })
}


internal fun MainActivity.switchTab(tabId: Int) {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        if (tabId !in setOf(R.id.nav_dashboard, R.id.nav_notes, R.id.nav_revision, R.id.nav_tests)) return@runOnUiThread
        isDirectExamFromDashboard = false
    if (isFullScreenReading && tabId != R.id.nav_notes) {
        toggleFullScreenReadingMode(false)
    }
    activeTabId = tabId
    updateTopBarVisibility()
    updateKeepScreenAwake()
    binding.dashboardWebView.visibility = if (tabId == R.id.nav_dashboard) View.VISIBLE else View.GONE
    binding.notesTabContainer.visibility = if (tabId == R.id.nav_notes) View.VISIBLE else View.GONE
    binding.revisionTabContainer.visibility = if (tabId == R.id.nav_revision) View.VISIBLE else View.GONE
    binding.testsTabContainer.visibility = if (tabId == R.id.nav_tests) View.VISIBLE else View.GONE

    if (binding.bottomNav.selectedItemId != tabId) {
        isProgrammaticTabSelect = true
        try {
            binding.bottomNav.selectedItemId = tabId
        } finally {
            isProgrammaticTabSelect = false
        }
    }

    when (tabId) {
        R.id.nav_dashboard -> {
            if (dashboardWebViewReady) {
                binding.dashboardWebView.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
            }
        }
        R.id.nav_notes -> {
            updateNotesTabModeVisibility()
            if (notesMode == NotesMode.EBOOKS) {
                if (activeEbookSubjectId != null) renderEbooksChaptersSubpage()
                else renderEbooksSubjectsLanding()
            } else if (notesLevel == NotesLevel.SUBJECTS) {
                renderNotesSubjectsLanding()
            } else if (notesLevel == NotesLevel.UNITS) {
                renderNotesUnitsBrowser()
            } else if (activeSubject?.chapters.isNullOrEmpty() && subjectLoadJob?.isActive != true) {
                loadSelectedSubjectChapters()
            } else if (!notesRenderedOnce) {
                renderNotesDocument()
            }
        }
        R.id.nav_revision -> {
            loadRevisionPortal()
            if (revisionWebViewReady) {
                binding.revisionWebView.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
            }
        }
        R.id.nav_tests -> loadTestsPortal()
    }
    }
}


internal fun MainActivity.updateKeepScreenAwake() {
    val shouldKeepAwake = activeTabId != R.id.nav_dashboard &&
        AppPreferences.isKeepScreenAwakeEnabled(this)
    if (shouldKeepAwake) window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    else window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
}


internal fun MainActivity.performOptionHapticFeedback() {
    if (!AppPreferences.isHapticFeedbackEnabled(this) || isFinishing || isDestroyed) return
    runOnUiThread {
        if (!isFinishing && !isDestroyed) {
            binding.root.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
        }
    }
}


internal fun MainActivity.styleNotesModeSwitchButtons(brandSolid: Int, primaryInk: Int, borderColor: Int) {
    val isA4 = notesMode == NotesMode.A4_NOTES
    binding.btnNotesModeA4.apply {
        backgroundTintList = ColorStateList.valueOf(if (isA4) brandSolid else Color.TRANSPARENT)
        setTextColor(if (isA4) Color.WHITE else primaryInk)
        strokeColor = ColorStateList.valueOf(if (isA4) brandSolid else borderColor)
        strokeWidth = if (isA4) 0 else (1 * resources.displayMetrics.density).roundToInt().coerceAtLeast(1)
    }
    binding.btnNotesModeEbooks.apply {
        backgroundTintList = ColorStateList.valueOf(if (!isA4) brandSolid else Color.TRANSPARENT)
        setTextColor(if (!isA4) Color.WHITE else primaryInk)
        strokeColor = ColorStateList.valueOf(if (!isA4) brandSolid else borderColor)
        strokeWidth = if (!isA4) 0 else (1 * resources.displayMetrics.density).roundToInt().coerceAtLeast(1)
    }
}


internal fun MainActivity.syncQuickReadingControlsUi() {
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    binding.notesReaderStage.tvQuickFontVal.text = String.format(Locale.US, "%.1fpx", printState.fontSizePx)
    binding.notesReaderStage.btnQuickFontStyle.text = if (printState.useHandwrittenFont) {
        if (isEn) "Kalam Hand" else "कलम शैली"
    } else {
        if (isEn) "Textbook" else "टेक्स्टबुक"
    }
    binding.notesReaderStage.btnQuickLineSpacing.text = String.format(Locale.US, "%s %.2g", if (isEn) "Line" else "लाइन", printState.lineHeight)
    binding.notesReaderStage.btnQuickPyqFilter.text = when (printState.pyqFilterMode) {
        PyqFilterMode.REPEATED_VVI -> if (isEn) "PYQ: VVI ≥2" else "PYQ: VVI ≥2"
        PyqFilterMode.UNIQUE_ONLY -> if (isEn) "PYQ: Unique" else "PYQ: यूनिक"
        PyqFilterMode.ALL -> if (isEn) "PYQ: All" else "PYQ: सभी"
    }
    binding.notesReaderStage.btnQuickSections.text = if (isEn) "Sections ▾" else "अनुभाग ▾"
}


internal fun MainActivity.showQuickSectionsPickerDialog() {
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val labels = arrayOf(
        if (isEn) "Theory & NCERT Key Facts" else "थ्योरी व NCERT तथ्य",
        if (isEn) "Comparison & Data Tables" else "सारणियाँ (Tables)",
        if (isEn) "SVG Diagrams & Graphs" else "SVG आरेख व ग्राफ़",
        if (isEn) "VVI Board Alerts" else "VVI बोर्ड अलर्ट",
        if (isEn) "1-Mark Objective PYQs" else "1-अंक वस्तुनिष्ठ PYQ",
        if (isEn) "2-Mark Short PYQs" else "2-अंक लघु उत्तरीय PYQ",
        if (isEn) "5-Mark Long PYQs" else "5-अंक दीर्घ उत्तरीय PYQ",
        if (isEn) "2027 Expected Questions" else "2027 संभावित प्रश्न",
        if (isEn) "Hide Answers (Practice Mode)" else "उत्तर छुपाएँ (अभ्यास मोड)"
    )
    val checked = booleanArrayOf(
        printState.includeTheory,
        printState.includeTables,
        printState.includeDiagrams,
        printState.includeVvi,
        printState.includeObjectivePyqs,
        printState.includeShortPyqs,
        printState.includeLongPyqs,
        printState.includeExpected2027,
        printState.hideAnswers
    )
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Reading Sections" else "पठन अनुभाग चुनें")
        .setMultiChoiceItems(labels, checked) { _, which, isChecked ->
            checked[which] = isChecked
        }
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .setPositiveButton(if (isEn) "Apply" else "लागू करें") { _, _ ->
            printState = printState.copy(
                includeTheory = checked[0],
                includeTables = checked[1],
                includeDiagrams = checked[2],
                includeVvi = checked[3],
                includeObjectivePyqs = checked[4],
                includeShortPyqs = checked[5],
                includeLongPyqs = checked[6],
                includeExpected2027 = checked[7],
                hideAnswers = checked[8]
            )
            AppPreferences.savePrintState(this, printState)
            renderNotesDocument()
        }
        .show()
}

