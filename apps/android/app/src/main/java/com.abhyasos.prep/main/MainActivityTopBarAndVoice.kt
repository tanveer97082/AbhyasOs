package com.abhyasos.prep

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.Editable
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextWatcher
import android.text.style.AbsoluteSizeSpan
import android.util.Log
import android.view.View
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale


@SuppressLint("SetJavaScriptEnabled", "SetTextI18n")
internal fun MainActivity.setupTopBar() {
    applyMediumLocalizationToChrome()
    setSafeClickListener(binding.topAppBar.btnOpenNavDrawer, "Open Navigation Drawer") {
        showNavigationDrawerDialog()
    }
    setSafeClickListener(binding.topAppBar.btnAdminTopSearch, "Admin Command Search") {
        showAdminTopCommandPaletteDialog()
    }
    setSafeClickListener(binding.topAppBar.btnOpenNotices, "Open Official Board Notices") {
        showOfficialBsebNoticesDrawer()
    }
    setSafeClickListener(binding.topAppBar.btnAdminTopDemo, "Demo & View As Menu") {
        showAdminTopDemoSwitcherDialog()
    }
    setSafeClickListener(binding.topAppBar.btnAdminTopRefresh, "Sync Admin Dashboard") {
        bridgeAdminFetchDashboard()
        bridgeAdminFetchSystemHealth("topbar_health")
        bridgeAdminFetchJobStatus("topbar_jobs")
        Toast.makeText(this, "Syncing admin dashboard…", Toast.LENGTH_SHORT).show()
    }
    setSafeClickListener(binding.topAppBar.btnAdminTopSignOut, "Admin Sign Out") {
        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.logout_confirm_title)
            .setMessage(R.string.logout_confirm_message)
            .setNegativeButton(R.string.logout_confirm_no, null)
            .setPositiveButton(R.string.logout_confirm_yes) { _, _ ->
                bridgeRequestGoogleSignOut()
            }
            .show()
    }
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
        val isEn = true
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
            safeEvaluateJavascript(dashboardWebView, dashboardWebViewReady,
                "if (window.openTargetSetupModal) window.openTargetSetupModal();")
        }
    }
    setSafeClickListener(binding.topAppBar.btnTopBarStreak, "Open Study Streak Breakdown") {
        if (binding.bottomNav.selectedItemId != R.id.nav_dashboard) {
            binding.bottomNav.selectedItemId = R.id.nav_dashboard
        }
        safeEvaluateJavascript(dashboardWebView, dashboardWebViewReady,
            "if (window.openStreakBreakdownModal) window.openStreakBreakdownModal();")
    }
    setSafeClickListener(binding.topAppBar.btnTopBarXp, "Open Study XP Breakdown") {
        if (binding.bottomNav.selectedItemId != R.id.nav_dashboard) {
            binding.bottomNav.selectedItemId = R.id.nav_dashboard
        }
        safeEvaluateJavascript(dashboardWebView, dashboardWebViewReady,
            "if (window.openXpBreakdownModal) window.openXpBreakdownModal();")
    }
    setSafeClickListener(binding.topAppBar.btnTopBarLeaderboard, "Open All-Bihar Leaderboard") {
        if (binding.bottomNav.selectedItemId != R.id.nav_dashboard) {
            binding.bottomNav.selectedItemId = R.id.nav_dashboard
        }
        safeEvaluateJavascript(dashboardWebView, dashboardWebViewReady,
            "if (window.openLeaderboardModal) window.openLeaderboardModal();")
    }
    setSafeClickListener(binding.topAppBar.btnTopBarGoogleAuth, "Google Sign-In") {
        handleGoogleAuthTopBarTap()
    }
    refreshGoogleAuthTopBarChip()
    setSafeClickListener(binding.topAppBar.btnOpenSettings, "Open Settings") {
        openSettingsScreen()
    }
    setSafeClickListener(binding.topAppBar.btnTopBarDownloadApk, "Download APK") {
        openDownloadApkAction()
    }
    refreshTopBarActionVisibility()
    refreshTopBarStreakBadge()
    refreshTopBarTargetBadge(0, 3)
    refreshTopBarXpBadge(0)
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

private data class AdminQuickCommand(
    val label: String,
    val tab: String,
    val isHomeHub: Boolean = false,
    val nativeAction: (() -> Unit)? = null
)

private fun MainActivity.showAdminTopCommandPaletteDialog() {
    val commands = listOf(
        AdminQuickCommand("🏠 Admin Home", "home", isHomeHub = true),
        AdminQuickCommand("👥 Users & Students", "users"),
        AdminQuickCommand("🎭 Create Demo Account", "demo_create") {
            if (activeTabId != R.id.nav_dashboard) switchTab(R.id.nav_dashboard)
            if (!isFinishing && !isDestroyed) {
                dashboardWebView?.evaluateJavascript(
                    "if (window.__AbhyasOpenDemoAccountCreator) window.__AbhyasOpenDemoAccountCreator();",
                    null
                )
            }
        },
        AdminQuickCommand("🎭 Role Architect", "roles"),
        AdminQuickCommand("📚 Question Bank & Tags", "questions"),
        AdminQuickCommand("📝 Notes & CMS", "notes"),
        AdminQuickCommand("🔴 Live Tests", "tests"),
        AdminQuickCommand("🏆 Leaderboard Rules", "leaderboard"),
        AdminQuickCommand("🔒 Uninstall Queue", "uninstall"),
        AdminQuickCommand("🗑️ Deletion Requests", "deletions"),
        AdminQuickCommand("🧩 Feature Flags", "features"),
        AdminQuickCommand("🔐 Auth & OTP", "auth"),
        AdminQuickCommand("🏪 Update Router", "updates"),
        AdminQuickCommand("🔥 Firebase Studio", "studio"),
        AdminQuickCommand("🐞 Crash Reports", "crashes"),
        AdminQuickCommand("📜 Audit Log", "audit"),
        AdminQuickCommand("👤 Admin Profile", "admin_profile") { openAdminProfileScreen() },
        AdminQuickCommand("⚙️ Admin Settings", "admin_settings") { openSettingsScreen(forceAdminMode = true) }
    )
    val dp = resources.displayMetrics.density
    val pad = (14 * dp).toInt()
    val container = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(pad, (8 * dp).toInt(), pad, 0)
    }
    val etSearch = EditText(this).apply {
        hint = "Search admin section or command…"
        isSingleLine = true
        setMinHeight((48 * dp).toInt())
    }
    val filtered = commands.toMutableList()
    val adapter = ArrayAdapter(this, android.R.layout.simple_list_item_1, filtered.map { it.label }.toMutableList())
    val listView = ListView(this).apply {
        this.adapter = adapter
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            (280 * dp).toInt()
        )
    }
    container.addView(etSearch)
    container.addView(listView)

    val dialog = MaterialAlertDialogBuilder(this)
        .setTitle("🔍 Admin Command Palette")
        .setView(container)
        .setNegativeButton("Close", null)
        .create()

    etSearch.addTextChangedListener(object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
        override fun afterTextChanged(s: Editable?) {
            val q = s?.toString()?.trim()?.lowercase(Locale.ENGLISH).orEmpty()
            filtered.clear()
            filtered.addAll(
                if (q.isBlank()) commands
                else commands.filter { it.label.lowercase(Locale.ENGLISH).contains(q) || it.tab.contains(q) }
            )
            adapter.clear()
            adapter.addAll(filtered.map { it.label })
            adapter.notifyDataSetChanged()
        }
    })

    listView.setOnItemClickListener { _, _, position, _ ->
        val cmd = filtered.getOrNull(position) ?: return@setOnItemClickListener
        dialog.dismiss()
        if (cmd.nativeAction != null) {
            cmd.nativeAction.invoke()
            return@setOnItemClickListener
        }
        val needsSwitch = activeTabId != R.id.nav_dashboard
        if (needsSwitch) switchTab(R.id.nav_dashboard)
        val js = if (cmd.isHomeHub) {
            "if (window.__AbhyasOpenAdminHome) window.__AbhyasOpenAdminHome('${cmd.tab}');"
        } else {
            "if (window.__AbhyasOpenAdminTab) window.__AbhyasOpenAdminTab('${cmd.tab}');"
        }
        if (needsSwitch) {
            binding.root.postDelayed({
                if (!isFinishing && !isDestroyed && dashboardWebViewReady) {
                    dashboardWebView?.evaluateJavascript(js, null)
                }
            }, 120L)
        } else if (dashboardWebViewReady && !isFinishing && !isDestroyed) {
            dashboardWebView?.evaluateJavascript(js, null)
        }
    }
    dialog.show()
}

private fun MainActivity.showAdminTopDemoSwitcherDialog() {
    val options = arrayOf(
        "🎭 Create Loginable Demo Account",
        "🎓 View As Student (Preview Learner UI)",
        "⭐ View As Verified Topper",
        "👨‍🏫 View As Tutor",
        "↩ Reset to My Real Admin Role"
    )
    MaterialAlertDialogBuilder(this)
        .setTitle("🎭 Demo Account & View As")
        .setItems(options) { _, which ->
            if (activeTabId != R.id.nav_dashboard) switchTab(R.id.nav_dashboard)
            val js = when (which) {
                0 -> "if (window.__AbhyasOpenDemoAccountCreator) window.__AbhyasOpenDemoAccountCreator();"
                1 -> "if (window.__AbhyasSetViewAsRole) window.__AbhyasSetViewAsRole('student');"
                2 -> "if (window.__AbhyasSetViewAsRole) window.__AbhyasSetViewAsRole('topper');"
                3 -> "if (window.__AbhyasSetViewAsRole) window.__AbhyasSetViewAsRole('tutor');"
                else -> "if (window.__AbhyasSetViewAsRole) window.__AbhyasSetViewAsRole('');"
            }
            if (dashboardWebViewReady && !isFinishing && !isDestroyed) {
                dashboardWebView?.evaluateJavascript(js, null)
            } else {
                openSettingsScreen(forceAdminMode = true)
            }
        }
        .setNegativeButton("Cancel", null)
        .show()
}


internal fun formatTopBarCircleBadge(icon: String, label: String): CharSequence {
    val ssb = SpannableStringBuilder()
    ssb.append(icon)
    ssb.setSpan(AbsoluteSizeSpan(11, true), 0, ssb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    ssb.append("\n")
    val start = ssb.length
    ssb.append(label)
    val labelSizeSp = if (label.length >= 5) 8 else 9
    ssb.setSpan(AbsoluteSizeSpan(labelSizeSp, true), start, ssb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    return ssb
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.refreshTopBarStreakBadgeValue(days: Int) {
    val safeDays = days.coerceAtLeast(1)
    binding.topAppBar.btnTopBarStreak.text = formatTopBarCircleBadge("🔥", "${safeDays}d")
    binding.topAppBar.btnTopBarStreak.contentDescription = "$safeDays day study streak"
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.refreshTopBarStreakBadge() {
    val streak = try {
        val obj = JSONObject(AppPreferences.getAnalyticsJson(this))
        obj.optInt("streakDays", 1).coerceAtLeast(1)
    } catch (_: Exception) {
        1
    }
    refreshTopBarStreakBadgeValue(streak)
}


internal fun MainActivity.refreshTopBarXpBadge(totalXp: Int) {
    val cleanXp = totalXp.coerceAtLeast(0)
    val label = if (cleanXp >= 1000) {
        String.format(Locale.US, "%.1fk", cleanXp / 1000.0).replace(".0k", "k")
    } else {
        "$cleanXp XP"
    }
    binding.topAppBar.btnTopBarXp.text = formatTopBarCircleBadge("⭐", label)
    binding.topAppBar.btnTopBarXp.contentDescription = "$cleanXp XP"
}


internal fun MainActivity.refreshTopBarTargetBadge(done: Int, total: Int) {
    val safeTotal = total.coerceAtLeast(1)
    val safeDone = done.coerceIn(0, safeTotal)
    val label = if (safeDone >= safeTotal) "✓" else "$safeDone/$safeTotal"
    binding.topAppBar.btnTopBarTarget.text = formatTopBarCircleBadge("🎯", label)
    binding.topAppBar.btnTopBarTarget.contentDescription = "Daily target $safeDone of $safeTotal"
}


internal fun MainActivity.refreshGoogleAuthTopBarChip() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        val user = GoogleSignInManager.currentUser(this)
        val isEn = true
        binding.topAppBar.btnTopBarGoogleAuth.text = when {
            user == null && isPortalGuestMode -> "🔑"
            user == null -> "G"
            GoogleSignInManager.isAdmin(this) -> "👑"
            else -> "✓"
        }
        binding.topAppBar.btnTopBarGoogleAuth.contentDescription = when {
            user != null -> user.email.ifBlank { if (isEn) "Google account" else "Google खाता" }
            isPortalGuestMode -> if (isEn) "Guest Mode — Sign in" else "गेस्ट मोड — साइन इन करें"
            else -> if (isEn) "Sign in with Google" else "Google से साइन इन करें"
        }
    }
}


/**
 * Role-gated top bar action visibility, called once from setupTopBar() and
 * whenever auth state changes. Keeps admin actions behind a single gate while
 * exposing essential actions (Google auth, Download APK, Settings) to both
 * guest and signed-in users.
 */
@SuppressLint("SetTextI18n")
internal fun MainActivity.refreshTopBarActionVisibility() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        val showBar = binding.topAppBar.root.visibility == View.VISIBLE
        val isAdmin = GoogleSignInManager.isAdmin(this)

        // Google auth chip: visible to guests (sign in) and signed-in users alike.
        binding.topAppBar.btnTopBarGoogleAuth.visibility = if (showBar && !isPreLoginGateActive) View.VISIBLE else View.GONE
        refreshGoogleAuthTopBarChip()

        // Download APK: visible to both guest and signed-in users.
        binding.topAppBar.btnTopBarDownloadApk.visibility = if (showBar) View.VISIBLE else View.GONE

        // Settings: always reachable from the top bar when the bar is shown.
        binding.topAppBar.btnOpenSettings.visibility = if (showBar) View.VISIBLE else View.GONE

        // Admin actions remain role-gated (handled centrally in updateTopBarVisibility);
        // here we just make sure the sign-out chip reflects admin state.
        if (isAdmin) {
            binding.topAppBar.btnAdminTopSignOut.contentDescription = resources.getString(R.string.cd_admin_top_sign_out)
        }
    }
}

/**
 * Opens the APK download/update flow from the top bar. Visible to both guest
 * and signed-in users.
 */
internal fun MainActivity.openDownloadApkAction() {
    if (isFinishing || isDestroyed) return
    val ready = GitHubUpdater.getDownloadedReadyApk(this)
    if (ready != null) {
        launchReadyApkInstall(ready.first)
    } else {
        startBackgroundUpdateCheckFromTopBar()
    }
}

/**
 * Kicks off a background APK update check from the top bar Download APK action,
 * then shows the ready banner once complete.
 */
private fun MainActivity.startBackgroundUpdateCheckFromTopBar() {
    if (isFinishing || isDestroyed) return
    val context = this
    Toast.makeText(context, "Checking for APK updates…", Toast.LENGTH_SHORT).show()
    lifecycleScope.launch {
        try {
            val result = GitHubUpdater.checkLatestRelease(context)
            if (context.isFinishing || context.isDestroyed) return@launch
            when (result) {
                is UpdateCheckResult.UpdateAvailable -> {
                    val rel = result.release
                    context.startBackgroundApkDownload(rel)
                }
                else -> {
                    Toast.makeText(
                        context,
                        "You're on the latest version.",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        } catch (ex: Exception) {
            showActionError("Could not check for updates right now.")
        }
    }
}

internal fun MainActivity.openAccountAuthFlow() {
    if (isPreLoginGateActive || isFinishing || isDestroyed) return
    val currentUri = dashboardWebView?.url?.let { runCatching { android.net.Uri.parse(it) }.getOrNull() }
    val onDashboardPortal = currentUri?.host.equals(APP_ASSETS_HOST, ignoreCase = true) &&
        currentUri?.path == "/assets/exam_portal.html" &&
        currentUri?.query?.contains("mode=dashboard") == true
    if (dashboardWebViewReady && onDashboardPortal) {
        pendingOpenAuthModalInDashboard = false
        if (activeTabId != R.id.nav_dashboard) {
            switchTab(R.id.nav_dashboard)
        }
        dashboardWebView?.evaluateJavascript(
            "if (window.openPortalAccountModal) window.openPortalAccountModal();",
            null
        )
    } else {
        pendingOpenAuthModalInDashboard = true
        switchTab(R.id.nav_dashboard)
    }
}


internal fun MainActivity.handleGoogleAuthTopBarTap() {
    if (isPreLoginGateActive) return
    openAccountAuthFlow()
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
        } catch (ex: CancellationException) {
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
        val studentChrome = isStudentChromeVisible()
        val rawName = if (!studentChrome) {
            AppPreferences.getAdminDisplayName(this).trim()
        } else {
            AppPreferences.getStudentName(this).trim()
        }
        val displayUserName = when {
            rawName.isNotBlank() && !rawName.equals("Student", ignoreCase = true) -> rawName
            GoogleSignInManager.currentUser(this) == null && isPortalGuestMode -> "Guest"
            rawName.isNotBlank() -> rawName
            else -> if (!studentChrome) "Admin" else "Student"
        }
        val firstName = displayUserName.split(Regex("\\s+")).firstOrNull()?.takeIf { it.isNotBlank() }
            ?: if (!studentChrome) "Admin" else "Student"
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        val greeting = when {
            hour < 12 -> "Good Morning"
            hour < 17 -> "Good Afternoon"
            else -> "Good Evening"
        }
        val roleLabelPrefix = if (!studentChrome) {
            when (GoogleSignInManager.getResolvedUserRole(this).trim().lowercase(Locale.US)) {
                "super_admin" -> "👑 Owner"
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
        // Bottom nav titles come from strings.xml (respect the user's language/medium);
        // do not hardcode English here.
        binding.bottomNav.menu.findItem(R.id.nav_dashboard)?.title = resources.getString(R.string.nav_dashboard)
        binding.bottomNav.menu.findItem(R.id.nav_notes)?.title = resources.getString(R.string.nav_notes)
        binding.bottomNav.menu.findItem(R.id.nav_revision)?.title = resources.getString(R.string.nav_revision)
        binding.bottomNav.menu.findItem(R.id.nav_tests)?.title = resources.getString(R.string.nav_tests)
        binding.bottomNav.menu.findItem(R.id.nav_community)?.title = resources.getString(R.string.nav_community)

        binding.btnNotesModeA4.text = "📝 A4 Chapter Notes"
        binding.btnNotesModeEbooks.text = "📚 NCERT / BSEB E-Books"
        binding.ebooksSubjectsView.tvEbooksLandingTitle.text = "NCERT / BSEB E-Books"
        binding.ebooksSubjectsView.tvEbooksLandingSub.visibility = View.GONE

        binding.notesSubjectsLanding.tvNotesLandingTitle.text = "A4 Notes & PDF Studio"
        binding.notesSubjectsLanding.tvNotesLandingSub.visibility = View.GONE
        binding.notesUnitsBrowser.btnNotesBackToSubjects.text = "‹"
        binding.notesUnitsBrowser.btnOpenMultiChapterPicker.text = "🎯 Custom Study"
        binding.notesUnitsBrowser.btnOpenFullBook.text = "📄 PDF Builder"
        binding.notesReaderStage.btnToggleReadingControls.text = "📖 Reading Controls"
        binding.notesReaderStage.btnOpenPrintStudio.text = "🖨️ Print Studio"
        binding.notesReaderStage.btnQuickDownloadPdf.text = "📥 PDF"
        binding.notesReaderStage.btnQuickSharePdf.text = "📤 Share"
        binding.updateReadyBanner.btnBannerInstallUpdate.text = "Install"
        binding.notesReaderStage.btnJumpTheory.text = "Theory"
        binding.notesReaderStage.btnJumpTables.text = "Tables & SVGs"
        binding.notesReaderStage.btnJumpPyqs.text = "2011–2026 PYQs"
        binding.notesReaderStage.btnToggleChapterSearch.text = "🔍 Search"
        binding.notesReaderStage.btnNotesBackToUnits.text = "‹"
        binding.notesReaderStage.btnToggleFullScreen.text = "⛶ Full Screen"
        binding.notesReaderStage.btnToggleNotesToolsDrawer.visibility = View.GONE
        binding.notesReaderStage.notesToolsDrawer.visibility = View.GONE
        refreshTopBarStreakBadge()
        binding.notesReaderStage.etChapterSearchInput.hint = "Search inside chapter..."
        binding.notesReaderStage.btnExitFullScreen.text = "✕ Exit Full Screen"
        syncQuickReadingControlsUi()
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
