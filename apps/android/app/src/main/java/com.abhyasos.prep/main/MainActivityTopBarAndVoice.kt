package com.abhyasos.prep

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.AbsoluteSizeSpan
import android.util.Log
import android.view.View
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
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
            dashboardWebView?.evaluateJavascript(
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
            dashboardWebView?.evaluateJavascript(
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
            dashboardWebView?.evaluateJavascript(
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
            dashboardWebView?.evaluateJavascript(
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
        val isEn = printState.studyMedium == StudyMedium.ENGLISH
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
        val isEn = printState.studyMedium == StudyMedium.ENGLISH
        val rawName = AppPreferences.getStudentName(this).trim()
        val displayUserName = when {
            rawName.isNotBlank() && !rawName.equals("Student", ignoreCase = true) -> rawName
            GoogleSignInManager.currentUser(this) == null && isPortalGuestMode -> if (isEn) "Guest" else "अतिथि"
            rawName.isNotBlank() -> rawName
            else -> "Student"
        }
        val firstName = displayUserName.split(Regex("\\s+")).firstOrNull()?.takeIf { it.isNotBlank() } ?: "Student"
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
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
        binding.bottomNav.menu.findItem(R.id.nav_dashboard)?.title = if (isEn) "Dashboard" else "डैशबोर्ड"
        binding.bottomNav.menu.findItem(R.id.nav_notes)?.title = if (isEn) "Notes & E-Books" else "नोट्स व ई-बुक"
        binding.bottomNav.menu.findItem(R.id.nav_revision)?.title = if (isEn) "Revision" else "रिवीज़न"
        binding.bottomNav.menu.findItem(R.id.nav_tests)?.title = if (isEn) "Tests" else "टेस्ट व सेट्स"
        binding.bottomNav.menu.findItem(R.id.nav_community)?.title = if (isEn) "Community" else "कम्युनिटी"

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
