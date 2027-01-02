package com.abhyasos.prep

import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.util.Log
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.WindowManager
import android.webkit.WebView
import android.widget.CompoundButton
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import java.util.Locale
import kotlin.math.roundToInt


internal fun MainActivity.openSettingsScreen(forceAdminMode: Boolean? = null) {
    if (isPreLoginGateActive) return
    val isAdminUser = GoogleSignInManager.isAdmin(this)
    val resolvedRole = GoogleSignInManager.getResolvedUserRole(this).trim().lowercase(Locale.ENGLISH)
    val hasStaff = isAdminUser || resolvedRole in setOf(
        "super_admin", "admin", "tutor", "mentor", "tester", "owner"
    )
    val effectiveRole = portalEffectiveRole.ifBlank { resolvedRole }
    val isAdminMode = forceAdminMode ?: (hasStaff && effectiveRole !in setOf("student", "topper"))
    startActivity(
        Intent(this, SettingsActivity::class.java).apply {
            putExtra(SettingsActivity.EXTRA_ADMIN_MODE, isAdminMode)
        }
    )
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

    // Repaint update-ready banner on theme switch so text/button stay visible in night mode
    val bannerBtnBg = if (isLightTopBar) Color.WHITE else Color.parseColor("#F9FAFB")
    val bannerBtnInk = if (isLightTopBar) Color.parseColor("#0F4C5C") else Color.parseColor("#111827")
    binding.updateReadyBanner.tvUpdateReadyLabel.setTextColor(topBarInk)
    binding.updateReadyBanner.btnBannerInstallUpdate.setTextColor(bannerBtnInk)
    binding.updateReadyBanner.btnBannerInstallUpdate.backgroundTintList = ColorStateList.valueOf(bannerBtnBg)
    binding.topAppBar.tvTopBarTitle.setTextColor(topBarInk)
    listOf(
        binding.topAppBar.btnTopBarTarget,
        binding.topAppBar.btnTopBarStreak,
        binding.topAppBar.btnTopBarGoogleAuth,
        binding.topAppBar.btnAdminTopSearch,
        binding.topAppBar.btnOpenNotices,
        binding.topAppBar.btnAdminTopDemo,
        binding.topAppBar.btnAdminTopRefresh,
        binding.topAppBar.btnAdminTopSignOut
    ).forEach { chip ->
        chip.backgroundTintList = ColorStateList.valueOf(chipBg)
        chip.setTextColor(topBarInk)
        chip.strokeColor = ColorStateList.valueOf(chipBorder)
    }
    listOf(binding.topAppBar.btnTopBarXp, binding.topAppBar.btnTopBarLeaderboard).forEach { chip ->
        chip.backgroundTintList = ColorStateList.valueOf(xpBg)
        chip.setTextColor(xpInk)
        chip.strokeColor = ColorStateList.valueOf(xpBorder)
    }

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
    binding.notesUnitsBrowser.btnOpenMultiChapterPicker.setTextColor(primaryInk)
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
    binding.notesReaderStage.tvChapterPickerChevron.setTextColor(primaryInk)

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
    binding.notesReaderStage.btnToggleReadingControls.setTextColor(primaryInk)
    binding.notesReaderStage.btnToggleReadingControls.strokeColor = ColorStateList.valueOf(borderColor)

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
    binding.notesReaderStage.btnQuickSharePdf.setTextColor(primaryInk)
    binding.notesReaderStage.btnQuickSharePdf.strokeColor = ColorStateList.valueOf(borderColor)
    binding.notesReaderStage.btnExitFullScreen.backgroundTintList = ColorStateList.valueOf(brandSolid)

    renderNotesSubjectsLanding()
    if (notesLevel == NotesLevel.UNITS) {
        renderNotesUnitsBrowser()
    }
    if (notesMode == NotesMode.EBOOKS) {
        if (activeEbookSubjectId != null) renderEbooksChaptersSubpage()
        else renderEbooksSubjectsLanding()
    }
    binding.bottomNav.setBackgroundColor(panelBg)
    val navIconColors = ColorStateList(
        arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
        intArrayOf(accentColor, secondaryInk)
    )
    binding.bottomNav.itemIconTintList = navIconColors
    binding.bottomNav.itemTextColor = navIconColors

    updateBookmarkButtonUi()
    updateCompleteChapterButtonUi()
    updateTopBarVisibility()

    val portalZoom = (AppPreferences.getUiScale(this) * 100f).toInt().coerceIn(85, 130)
    listOfNotNull(dashboardWebView, revisionWebView, testsWebView).forEach { wv ->
        wv.setBackgroundColor(surfaceBg)
        runCatching { wv.settings.textZoom = portalZoom }
    }
    // notesWebView ALWAYS stays pure white #FFFFFF and 100% zoom for A4 print fidelity
    notesWebView?.setBackgroundColor(Color.WHITE)

    if (pushToWebViews) {
        pushNativeStateToWebViews()
    }
    FloatingAiTutorService.refreshThemeIfRunning(this)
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
    updateBackCallbackState()
}


internal fun MainActivity.openEbooksSubjectSubpage(subjectId: String?) {
    activeEbookSubjectId = subjectId
    updateNotesTabModeVisibility()
    if (subjectId != null) {
        renderEbooksChaptersSubpage()
    } else {
        renderEbooksSubjectsLanding()
    }
    updateBackCallbackState()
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
    updateBackCallbackState()
}


internal fun MainActivity.isStudentChromeVisible(): Boolean {
    portalStudentChromeOverride?.let { return it }
    val user = GoogleSignInManager.currentUser(this) ?: return true
    val role = GoogleSignInManager.getResolvedUserRole(this).trim().lowercase(Locale.US)
    return role == "student" || role == "topper"
}


internal fun MainActivity.updateTopBarVisibility() {
    val preLoginLocked = (isPreLoginGateActive && portalStudentChromeOverride == null) || isOnboardingWizardOpen
    val studentChrome = isStudentChromeVisible()
    // Keep the top bar (hamburger/back) on the Tests & Exam Sets hub too, not just
    // Dashboard, so students/staff are never trapped on that screen. The live
    // exam itself stays immersive via isExamModeActive below.
    val showTopBar = !preLoginLocked &&
        (activeTabId == R.id.nav_dashboard || activeTabId == R.id.nav_tests) &&
        !isFullScreenReading && !isExamModeActive
    binding.topAppBar.root.visibility = if (showTopBar) View.VISIBLE else View.GONE
    val studentBadgesVis = if (showTopBar && studentChrome) View.VISIBLE else View.GONE
    val adminActionsVis = if (showTopBar && !studentChrome) View.VISIBLE else View.GONE
    binding.topAppBar.btnTopBarTarget.visibility = View.GONE
    binding.topAppBar.btnTopBarStreak.visibility = studentBadgesVis
    binding.topAppBar.btnTopBarXp.visibility = studentBadgesVis
    binding.topAppBar.btnTopBarLeaderboard.visibility = studentBadgesVis
    binding.topAppBar.btnAdminTopSearch.visibility = adminActionsVis
    binding.topAppBar.btnOpenNotices.visibility = adminActionsVis
    binding.topAppBar.btnAdminTopDemo.visibility = adminActionsVis
    binding.topAppBar.btnAdminTopRefresh.visibility = adminActionsVis
    binding.topAppBar.btnAdminTopSignOut.visibility = adminActionsVis
    // Chrome toggles: reachable from the top bar whenever it is shown. The theme
    // toggle is gated behind the theme_picker flag (same gate as its click
    // handler in MainActivityTopBarAndVoice.setupTopBar).
    binding.topAppBar.btnToggleFloatingAi.visibility = if (showTopBar) View.VISIBLE else View.GONE
    binding.topAppBar.btnQuickThemeToggle.visibility =
        if (showTopBar && AppPreferences.isFeatureEnabledCached(this, "theme_picker")) View.VISIBLE else View.GONE
    binding.topAppBar.btnOpenSettings.visibility = View.GONE
    // Role-gated essential top bar actions (Google auth, Download APK, Settings).
    refreshTopBarActionVisibility()
    binding.bottomNav.visibility = if (
        preLoginLocked || isExamModeActive || isFullScreenReading ||
            (!studentChrome && activeTabId != R.id.nav_tests)
    ) View.GONE else View.VISIBLE
    val minExamTopPad = if (isExamModeActive) (8 * resources.displayMetrics.density).roundToInt() else 0
    val topPad = if (showTopBar) 0 else maxOf(lastStatusBarTopInset, minExamTopPad)
    val bottomNavVisible = binding.bottomNav.visibility == View.VISIBLE
    val imeExtraBottom = if (lastImeBottomInset > 0) {
        (lastImeBottomInset - (if (bottomNavVisible) binding.bottomNav.height else 0)).coerceAtLeast(0)
    } else 0
    val bottomPad = when {
        imeExtraBottom > 0 -> imeExtraBottom
        !bottomNavVisible -> lastSystemBottomInset
        else -> 0
    }
    binding.tabContentContainer.setPadding(lastSystemLeftInset, topPad, lastSystemRightInset, bottomPad)
    val pal = resolveNativeThemePalette()
    val isNotesReaderPaper = activeTabId == R.id.nav_notes && notesMode == NotesMode.A4_NOTES && notesLevel == NotesLevel.READER
    val defaultStatusColor = when {
        isNotesReaderPaper -> Color.WHITE
        showTopBar -> pal.topBarBg
        else -> pal.surfaceBg
    }
    val statusBarColor = if (isExamModeActive) (liveExamStatusBarOverride ?: defaultStatusColor) else defaultStatusColor
    val navBarColor = if (bottomNavVisible) {
        pal.panelBg
    } else if (isExamModeActive) {
        liveExamStatusBarOverride ?: pal.surfaceBg
    } else {
        pal.surfaceBg
    }
    val lightStatus = if (isExamModeActive) {
        liveExamLightBarsOverride ?: isLightColorInt(statusBarColor)
    } else {
        isLightColorInt(statusBarColor)
    }
    val lightNav = if (isExamModeActive) {
        liveExamLightBarsOverride ?: isLightColorInt(navBarColor)
    } else {
        isLightColorInt(navBarColor)
    }
    // On API 35+ edge-to-edge, the root container renders behind the transparent status bar when topAppBar is hidden.
    binding.rootContainer.setBackgroundColor(if (!showTopBar) statusBarColor else pal.surfaceBg)
    SystemBarInsets.applySystemBarColors(
        window = window,
        statusBarColor = statusBarColor,
        navigationBarColor = navBarColor,
        lightStatusBars = lightStatus,
        lightNavigationBars = lightNav
    )
}


internal fun MainActivity.toggleFullScreenReadingMode(enabled: Boolean) {
    isFullScreenReading = enabled
    updateTopBarVisibility()
    binding.bottomNav.visibility = if (enabled || isExamModeActive || !isStudentChromeVisible()) View.GONE else View.VISIBLE
    binding.notesReaderStage.notesReaderControlBar.visibility = if (enabled) View.GONE else View.VISIBLE
    binding.notesReaderStage.notesControlDivider.visibility = if (enabled) View.GONE else View.VISIBLE
    binding.notesReaderStage.btnExitFullScreen.visibility = if (enabled) View.VISIBLE else View.GONE
    updateBackCallbackState()
}


internal fun MainActivity.setupBottomNavigation() {
    binding.bottomNav.isItemActiveIndicatorEnabled = false
    binding.bottomNav.selectedItemId = R.id.nav_dashboard
    binding.bottomNav.setOnItemSelectedListener { item ->
        if (isProgrammaticTabSelect) return@setOnItemSelectedListener true
        if (item.itemId == activeTabId) {
            if (item.itemId == R.id.nav_dashboard) {
                val currentUri = dashboardWebView?.url?.let { runCatching { Uri.parse(it) }.getOrNull() }
                val onDashboardAsset = currentUri?.host.equals(APP_ASSETS_HOST, ignoreCase = true) &&
                    currentUri?.path == "/assets/exam_portal.html" &&
                    currentUri.query?.contains("mode=dashboard") == true
                if (!onDashboardAsset) {
                    dashboardPortalLoaded = false
                    dashboardWebViewReady = false
                    loadDashboardPortal()
                } else if (dashboardWebViewReady && !isFinishing && !isDestroyed) {
                    dashboardWebView?.evaluateJavascript(
                        "if (window.closeAllPortalModals) window.closeAllPortalModals(); if (window.refreshDashboard) window.refreshDashboard();",
                        null
                    )
                }
            }
            return@setOnItemSelectedListener true
        }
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


/**
 * Returns the active WebView whose in-page navigation history should participate in back navigation.
 */
internal fun MainActivity.activeTabWebViewForBack(): WebView? = when (activeTabId) {
    R.id.nav_dashboard, R.id.nav_community -> dashboardWebView
    R.id.nav_revision -> revisionWebView
    R.id.nav_notes -> if (notesMode == NotesMode.A4_NOTES && notesLevel == NotesLevel.READER) notesWebView else null
    else -> null
}


/**
 * Returns true only when an in-app overlay, exam guard, sub-screen, WebView back stack,
 * or non-dashboard tab needs to intercept Back. Returning false at the Dashboard root allows
 * Android 14+ predictive back-to-home animations to run when `enableOnBackInvokedCallback="true"`.
 */
internal fun MainActivity.shouldInterceptBackPress(): Boolean {
    if (isExamModeActive || isExamLockActive || isFullScreenReading) return true
    if (isBindingInitialized() && binding.notesReaderStage.chapterSearchBar.visibility == View.VISIBLE) return true
    if (portalModalDialog?.isShowing == true ||
        navDrawerDialog?.isShowing == true ||
        screenCropDialog?.isShowing == true ||
        inAppTutorDialog?.isShowing == true ||
        activeStudioDialog?.isShowing == true ||
        activeInAppPdfDialog?.isShowing == true
    ) return true
    if (activeTabId == R.id.nav_notes) {
        if (notesMode == NotesMode.EBOOKS && activeEbookSubjectId != null) return true
        if (notesMode == NotesMode.A4_NOTES && notesLevel != NotesLevel.SUBJECTS) return true
    }
    if (activeTabId != R.id.nav_dashboard) return true
    if (activeTabWebViewForBack()?.canGoBack() == true) return true
    return false
}


internal fun MainActivity.updateBackCallbackState() {
    backPressedCallback?.isEnabled = shouldInterceptBackPress()
}


internal fun MainActivity.setupBackHandler() {
    val callback = object : OnBackPressedCallback(shouldInterceptBackPress()) {
        override fun handleOnBackPressed() {
            val activeWebView = activeTabWebViewForBack()
            when {
                portalModalDialog?.isShowing == true -> {
                    val modalWv = portalModalWebView
                    if (modalWv != null && modalWv.canGoBack()) {
                        modalWv.goBack()
                    } else {
                        portalModalDialog?.dismiss()
                    }
                    updateBackCallbackState()
                }
                navDrawerDialog?.isShowing == true -> {
                    navDrawerDialog?.dismiss()
                    updateBackCallbackState()
                }
                screenCropDialog?.isShowing == true -> {
                    screenCropDialog?.dismiss()
                    updateBackCallbackState()
                }
                inAppTutorDialog?.isShowing == true -> {
                    inAppTutorDialog?.dismiss()
                    updateBackCallbackState()
                }
                activeStudioDialog?.isShowing == true -> {
                    activeStudioDialog?.dismiss()
                    updateBackCallbackState()
                }
                activeInAppPdfDialog?.isShowing == true -> {
                    activeInAppPdfDialog?.dismiss()
                    updateBackCallbackState()
                }
                isExamModeActive && !isFinishing && !isDestroyed -> {
                    // A bare immersive exam lock (no live web test) needs a native
                    // exit confirmation so the guard is not dropped by an accidental
                    // back tap; an active CBT/team test confirms exit via the portal itself.
                    if (isExamLockActive && testsWebView == null) {
                        this@setupBackHandler.confirmExitExamLock()
                    } else {
                        testsWebView?.evaluateJavascript(
                            "if (window.onNativeExamBackPressed) window.onNativeExamBackPressed();",
                            null
                        )
                    }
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
                            testsWebView?.evaluateJavascript(
                                "if (window.onNativeDirectExamExit) window.onNativeDirectExamExit();",
                                null
                            )
                        }
                        binding.bottomNav.selectedItemId = R.id.nav_dashboard
                    }
                    val activeTestsWv = testsWebView
                    if (testsWebViewReady && activeTestsWv != null) {
                        activeTestsWv.evaluateJavascript(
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
                activeWebView != null && activeWebView.canGoBack() -> {
                    activeWebView.goBack()
                    updateBackCallbackState()
                }
                activeTabId != R.id.nav_dashboard -> binding.bottomNav.selectedItemId = R.id.nav_dashboard
                else -> {
                    isEnabled = false
                    finish()
                }
            }
        }
    }
    backPressedCallback = callback
    onBackPressedDispatcher.addCallback(this, callback)
}


internal fun MainActivity.switchTab(tabId: Int) {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        if (tabId !in setOf(R.id.nav_dashboard, R.id.nav_notes, R.id.nav_revision, R.id.nav_tests, R.id.nav_community)) return@runOnUiThread
        isDirectExamFromDashboard = false
    if (isFullScreenReading && tabId != R.id.nav_notes) {
        toggleFullScreenReadingMode(false)
    }
    activeTabId = tabId
    updateTopBarVisibility()
    updateKeepScreenAwake()
    updateBackCallbackState()
    // Show dashboard WebView for both Dashboard and Community tabs; hide for others.
    binding.dashboardWebViewContainer.visibility =
        if (tabId == R.id.nav_dashboard || tabId == R.id.nav_community) View.VISIBLE else View.GONE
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
            val currentUri = dashboardWebView?.url?.let { runCatching { Uri.parse(it) }.getOrNull() }
            val onDashboardAsset = currentUri?.host.equals(APP_ASSETS_HOST, ignoreCase = true) &&
                currentUri?.path == "/assets/exam_portal.html" &&
                currentUri.query?.contains("mode=dashboard") == true
            if (dashboardWebView != null && !onDashboardAsset) {
                dashboardPortalLoaded = false
                dashboardWebViewReady = false
                loadDashboardPortal()
            } else {
                loadDashboardPortal()
                if (dashboardWebViewReady && !isFinishing && !isDestroyed) {
                    when {
                        pendingOpenAuthModalInDashboard -> {
                            pendingOpenAuthModalInDashboard = false
                            dashboardWebView?.evaluateJavascript(
                                "if (window.openPortalAccountModal) window.openPortalAccountModal();",
                                null
                            )
                        }
                        pendingOpenLeaderboardInDashboard -> {
                            pendingOpenLeaderboardInDashboard = false
                            dashboardWebView?.evaluateJavascript(
                                "if (window.openLeaderboardModal) window.openLeaderboardModal();",
                                null
                            )
                        }
                        pendingOpenSyllabusInDashboard -> {
                            pendingOpenSyllabusInDashboard = false
                            dashboardWebView?.evaluateJavascript(
                                "if (window.openPortalSyllabusModal) window.openPortalSyllabusModal();",
                                null
                            )
                        }
                        else -> {
                            dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                        }
                    }
                }
            }
        }
        R.id.nav_community -> {
            ensureDashboardWebView()?.let { wv ->
                val communityUrl = "${APP_ASSETS_BASE_URL}portal/community.html"
                val currentUri = wv.url?.let { runCatching { Uri.parse(it) }.getOrNull() }
                val onCommunity = currentUri?.host.equals(APP_ASSETS_HOST, ignoreCase = true) &&
                    currentUri?.path?.endsWith("/community.html", ignoreCase = true) == true
                if (!onCommunity) {
                    dashboardPortalLoaded = false
                    dashboardWebViewReady = false
                    recordTrustedWebViewUrl(wv, communityUrl)
                    wv.loadUrl(communityUrl)
                } else if (dashboardWebViewReady && !isFinishing && !isDestroyed) {
                    wv.evaluateJavascript("if (window.communityPageLoaded) window.communityPageLoaded();", null)
                }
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
            } else if (!notesRenderedOnce || notesWebView == null) {
                renderNotesDocument()
            }
        }
        R.id.nav_revision -> {
            loadRevisionPortal()
            if (revisionWebViewReady && !isFinishing && !isDestroyed) {
                if (pendingOpenFlashcardsInRevision) {
                    pendingOpenFlashcardsInRevision = false
                    revisionWebView?.evaluateJavascript("if (window.openPortalFlashcards) window.openPortalFlashcards();", null)
                } else {
                    revisionWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                }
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
    val isEn = true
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
    val isEn = true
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

