package com.abhyasos.prep

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Locale
import java.util.UUID

internal fun MainActivity.bridgeSyncAppTheme(themeId: String?, statusBarHex: String?, isLightTheme: Boolean): String {
    val host = this
    val rawId = themeId?.trim().orEmpty()
    val parsedColor = runCatching {
        val hex = statusBarHex?.trim().orEmpty()
        if (hex.matches(Regex("^#[0-9A-Fa-f]{6}$"))) Color.parseColor(hex) else null
    }.getOrNull()
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        runCatching {
            if (rawId.isEmpty()) {
                liveExamStatusBarOverride = parsedColor ?: if (isLightTheme) Color.WHITE else Color.BLACK
                liveExamLightBarsOverride = isLightTheme
                val barColor = liveExamStatusBarOverride!!
                SystemBarInsets.applySystemBarColors(
                    window = window,
                    statusBarColor = barColor,
                    navigationBarColor = barColor,
                    lightStatusBars = isLightTheme,
                    lightNavigationBars = isLightTheme
                )
            } else {
                val chosen = AppThemeMode.fromPref(rawId)
                if (AppPreferences.getThemeMode(host) != chosen) {
                    AppPreferences.setThemeMode(host, chosen)
                }
                applyLiveThemeToUi(pushToWebViews = false)
                if (parsedColor != null) {
                    SystemBarInsets.applySystemBarColors(
                        window = window,
                        statusBarColor = parsedColor,
                        navigationBarColor = parsedColor,
                        lightStatusBars = isLightTheme,
                        lightNavigationBars = isLightTheme
                    )
                }
            }
        }
    }
    return if (rawId.isEmpty()) (if (isLightTheme) "light" else "dark") else AppThemeMode.fromPref(rawId).prefValue
}

internal fun MainActivity.bridgeSetStudyMedium(mediumCode: String) {
    val host = this
    val next = StudyMedium.fromPref(mediumCode)
    AppPreferences.setStudyMedium(host, next)
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        printState = printState.copy(studyMedium = next)
        applyMediumLocalizationToChrome()
        renderNotesSubjectsLanding()
        if (notesLevel == NotesLevel.UNITS) renderNotesUnitsBrowser()
        updateChapterUnitPickerLabel()
        updateBookmarkButtonUi()
        updateCompleteChapterButtonUi()
        pushNativeStateToWebViews()
        if (activeSubject != null && activeTabId == R.id.nav_notes && notesLevel == NotesLevel.READER) {
            renderNotesDocument()
        }
    }
}

internal fun MainActivity.bridgeSetActiveLanguageSubject(langCode: String) {
    val host = this
    val nextLang = ActiveLanguageSubject.fromPref(langCode)
    AppPreferences.setActiveLanguageSubject(host, nextLang)
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        activeLanguageSubject = nextLang
        renderNotesSubjectsLanding()
        val curSubId = activeSubjectSummary?.id
        if (curSubId != null && !AppPreferences.isSubjectEnabled(host, curSubId)) {
            loadSubject(nextLang.prefValue, initialChapterId = 1, switchToNotes = false)
        }
        pushNativeStateToWebViews()
    }
}

internal fun MainActivity.bridgeSavePrintSettingsJson(json: String) {
    if (json.length > 100_000) return
    val host = this
    val updated = AppPreferences.savePrintSettingsJson(host, json)
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        printState = updated.copy(
            studyMedium = AppPreferences.getStudyMedium(host),
            realPhysicalScale = false
        )
        if (activeSubject != null && activeTabId == R.id.nav_notes && notesLevel == NotesLevel.READER) {
            renderNotesDocument()
        }
    }
}

internal fun MainActivity.bridgeSyncCountdownWidget(payloadJson: String?) {
    val host = this
    val todayKey = java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
        timeZone = java.util.TimeZone.getTimeZone("Asia/Kolkata")
    }.format(java.util.Date())
    runCatching {
        val obj = JSONObject(payloadJson.orEmpty().ifBlank { "{}" })
        val done = when {
            obj.has("stepsDone") -> obj.optInt("stepsDone", 0)
            obj.has("doneCount") -> obj.optInt("doneCount", 0)
            else -> null
        }
        if (done != null) {
            AppPreferences.setWidgetTargetDoneCount(host, todayKey, done)
        }
        if (obj.has("targetBoardScore")) {
            val target = obj.optInt("targetBoardScore", 90)
            AppPreferences.setTargetBoardScore(host, target)
        }
        val medRaw = obj.optString("studyMedium", "").trim()
        if (medRaw.isNotBlank()) {
            AppPreferences.setStudyMedium(host, StudyMedium.fromPref(medRaw))
        }
        val subjectOverride = obj.optString("subjectId", obj.optString("nextSubjectId", "")).trim()
        val examDateOverride = obj.optString("examDate", obj.optString("nextExamDate", "")).trim()
        if (obj.has("subjectId") || obj.has("nextSubjectId") || obj.has("examDate") || obj.has("nextExamDate")) {
            AppPreferences.setWidgetCountdownOverride(host, subjectOverride, examDateOverride)
        }
    }
    ExamCountdownWidgetProvider.updateAllWidgets(host)
    runCatching {
        val mgr = AppWidgetManager.getInstance(host)
        val cn = ComponentName(host, ExamCountdownWidgetProvider::class.java)
        val ids = mgr?.getAppWidgetIds(cn)
        if (ids != null && ids.isNotEmpty()) {
            val updateIntent = Intent(host, ExamCountdownWidgetProvider::class.java).apply {
                action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
            }
            sendBroadcast(updateIntent)
        }
    }
}

internal fun MainActivity.bridgeSetFocusShieldConfigJson(configJson: String?) {
    val host = this
    runCatching {
        val obj = JSONObject(configJson ?: "{}")
        if (obj.has("enabled")) AppPreferences.setFocusShieldEnabled(host, obj.optBoolean("enabled"))
        if (obj.has("blockInstaReels")) AppPreferences.setBlockInstaReelsEnabled(host, obj.optBoolean("blockInstaReels", true))
        if (obj.has("blockYtShorts")) AppPreferences.setBlockYtShortsEnabled(host, obj.optBoolean("blockYtShorts", true))
        if (obj.has("blockYtEntertainment")) AppPreferences.setBlockYtEntertainmentEnabled(host, obj.optBoolean("blockYtEntertainment", true))
        if (obj.has("autoDuringFocusTimer")) AppPreferences.setFocusShieldAutoTimerEnabled(host, obj.optBoolean("autoDuringFocusTimer", true))
        if (obj.has("autoTimer")) AppPreferences.setFocusShieldAutoTimerEnabled(host, obj.optBoolean("autoTimer", true))
    }
}

internal fun MainActivity.bridgeApplyOnboardingWizardJson(payloadJson: String?) {
    val host = this
    try {
        val obj = JSONObject(payloadJson ?: "{}")
        val name = obj.optString("studentName", "").trim().take(36)
        if (name.isNotBlank()) AppPreferences.setStudentName(host, name)
        val district = obj.optString("studentDistrict", "").trim().take(48)
        if (district.isNotBlank()) AppPreferences.setStudentDistrict(host, district)
        val avatar = obj.optString("studentAvatar", "").trim().take(24)
        if (avatar.isNotBlank()) AppPreferences.setStudentAvatar(host, avatar)
        val med = obj.optString("studyMedium", "hi")
        val medEnum = StudyMedium.fromPref(med)
        AppPreferences.setStudyMedium(host, medEnum)
        printState = printState.copy(studyMedium = medEnum)
        val themeRaw = obj.optString("themeMode", "")
        if (themeRaw.isNotBlank()) {
            AppPreferences.setThemeMode(host, AppThemeMode.fromPref(themeRaw))
        }
        val goal = obj.optInt("dailyTargetGoal", 25)
        AppPreferences.setDailyTargetGoal(host, goal)
        if (obj.has("targetBoardScore")) {
            AppPreferences.setTargetBoardScore(host, obj.optInt("targetBoardScore", 90))
        }
        val goalCat = obj.optString("goalCategory", "").trim()
        if (goalCat.isNotBlank()) AppPreferences.setGoalCategory(host, goalCat)
        val board = obj.optString("board", "").trim()
        if (board.isNotBlank()) AppPreferences.setStudentBoard(host, board)
        val clsLvl = obj.optString("classLevel", "").trim()
        if (clsLvl.isNotBlank()) AppPreferences.setClassLevel(host, clsLvl)
        val stream = obj.optString("stream", "").trim()
        if (stream.isNotBlank()) AppPreferences.setStudentStream(host, stream)
        val trackId = obj.optString("targetTrackId", "").trim()
        if (trackId.isNotBlank()) AppPreferences.setTargetTrackId(host, trackId)
        val activeLang = obj.optString("activeLanguageSubject", "").trim()
        if (activeLang.isNotBlank()) {
            AppPreferences.setActiveLanguageSubject(host, ActiveLanguageSubject.fromPref(activeLang))
        }
        val subsArr = obj.optJSONArray("enabledSubjects")
        if (subsArr != null && subsArr.length() > 0) {
            val set = LinkedHashSet<String>()
            for (i in 0 until subsArr.length()) {
                val sid = subsArr.optString(i)
                if (sid.isNotBlank()) set.add(sid)
            }
            if (set.isNotEmpty()) AppPreferences.setEnabledSubjects(host, set)
        }
        AppPreferences.setOnboardingDone(host, true)
        runOnUiThread {
            if (!isFinishing && !isDestroyed) {
                applyMediumLocalizationToChrome()
                applyLiveThemeToUi()
                refreshOfficialNoticesBadgeAsync()
            }
        }
    } catch (_: Exception) {
        AppPreferences.setOnboardingDone(host, true)
    }
}

internal fun MainActivity.bridgeGetAppVersionInfo(): String {
    val host = this
    return try {
        val installed = getInstalledAppVersion()
        val aiSnap = OfflineAiTutorEngine.getStatus(host)
        JSONObject().apply {
            put("versionName", installed.name)
            put("versionCode", installed.code)
            put("otaBundleVersion", AppPreferences.getOtaBundleVersion(host).ifBlank { "Bundled (Offline APK)" })
            put("otaLastSyncedMs", AppPreferences.getOtaLastSyncedMs(host))
            put("readyApkTag", AppPreferences.getReadyApkTag(host))
            put("aiModelStatus", aiSnap.statusLabel)
            put("aiModelState", aiSnap.state.name)
            put("floatingTutorActive", FloatingAiTutorService.isRunning)
            put("floatingAiBubbleEnabled", AppPreferences.isFloatingAiBubbleEnabled(host))
            put("urduOcrModelReady", UrduOcrHelper.isUrduModelReady(host))
            put("studentName", AppPreferences.getStudentName(host))
            put("studentDistrict", AppPreferences.getStudentDistrict(host))
            put("goalCategory", AppPreferences.getGoalCategory(host))
            put("board", AppPreferences.getStudentBoard(host))
            put("classLevel", AppPreferences.getClassLevel(host))
            put("stream", AppPreferences.getStudentStream(host))
            put("targetTrackId", AppPreferences.getTargetTrackId(host))
            put("officialNoticeAutofetchEligible", AppPreferences.isOfficialNoticeAutofetchEligible(host))
            put("featureControlsJson", AppPreferences.getFeatureControlsJson(host))
            put("deviceUuid", AppPreferences.getOrCreateDeviceUuid(host))
            put("isAndroidApp", true)
        }.toString()
    } catch (_: Exception) {
        "{}"
    }
}

internal fun MainActivity.bridgeSetStudentIdentity(name: String?, district: String?) {
    val host = this
    val cleanName = name.orEmpty().trim().take(36)
    if (cleanName.isNotBlank()) {
        AppPreferences.setStudentName(host, cleanName)
    }
    val cleanDist = district.orEmpty().trim().take(48)
    if (cleanDist.isNotBlank()) {
        AppPreferences.setStudentDistrict(host, cleanDist)
    }
    runOnUiThread {
        if (!isFinishing && !isDestroyed) {
            applyMediumLocalizationToChrome()
            pushNativeStateToWebViews()
        }
    }
}

internal fun MainActivity.bridgeSubmitLeaderboardResult(resultJson: String?) {
    val host = this
    val raw = resultJson.orEmpty().trim()
    if (raw.isBlank() || raw.length > 50_000) return
    lifecycleScope.launch(Dispatchers.IO) {
        val res = FirebaseCommunityStore.submitOrQueueTestResult(host, raw).toString()
        broadcastJsEvent(
            "if (window.onNativeLeaderboardSynced) window.onNativeLeaderboardSynced(${JSONObject.quote(res)});"
        )
    }
}

internal fun MainActivity.bridgeFetchLeaderboard(
    callbackId: String?,
    scope: String?,
    district: String?,
    eventId: String?
) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "lb_main" }
    val safeScope = scope.orEmpty().trim().lowercase(Locale.US).ifBlank { "all" }
    val safeDist = district.orEmpty().trim().take(48)
    val safeEvent = eventId.orEmpty().trim().take(64)
    lifecycleScope.launch(Dispatchers.IO) {
        val res = FirebaseCommunityStore.fetchLeaderboard(
            context = host,
            scope = safeScope,
            districtFilter = safeDist,
            eventId = safeEvent
        ).toString()
        broadcastJsEvent(
            "if (window.onNativeLeaderboardResult) window.onNativeLeaderboardResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(res)});"
        )
    }
}

internal fun MainActivity.bridgeFetchLiveCommunityState(callbackId: String?) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "community_main" }
    lifecycleScope.launch(Dispatchers.IO) {
        val res = FirebaseCommunityStore.fetchLiveCommunityState(host).toString()
        broadcastJsEvent(
            "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(res)});"
        )
    }
}

internal fun MainActivity.bridgePublishSectionLiveTest(payloadJson: String?) {
    if (!GoogleSignInManager.isAdmin(this)) return
    val host = this
    val raw = payloadJson.orEmpty().trim()
    if (raw.isBlank() || raw.length > 20_000) return
    lifecycleScope.launch(Dispatchers.IO) {
        val obj = runCatching { JSONObject(raw) }.getOrNull() ?: return@launch
        FirebaseCommunityStore.publishLiveMegaTest(host, obj)
        val stateJson = FirebaseCommunityStore.fetchLiveCommunityState(host).toString()
        broadcastJsEvent(
            "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('section_live', ${JSONObject.quote(stateJson)});"
        )
    }
}

internal fun MainActivity.bridgeCloseActiveLiveTest() {
    val host = this
    lifecycleScope.launch(Dispatchers.IO) {
        FirebaseCommunityStore.closeActiveLiveMegaTest(host)
        val stateJson = FirebaseCommunityStore.fetchLiveCommunityState(host).toString()
        broadcastJsEvent(
            "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('section_close', ${JSONObject.quote(stateJson)});"
        )
    }
}

internal fun MainActivity.bridgeGetGoogleAuthState(): String = try {
    GoogleSignInManager.authStateJson(this)
} catch (_: Exception) {
    "{\"configured\":false,\"signedIn\":false}"
}

private fun MainActivity.syncAuthResultToChromeAndWebView(payload: String) {
    if (isFinishing || isDestroyed) return
    portalStudentChromeOverride = null
    if (GoogleSignInManager.currentUser(this) != null) {
        AppPreferences.setPortalGuestModeActive(this, false)
        isPortalGuestMode = false
        isPreLoginGateActive = false
    }
    updateTopBarVisibility()
    applyMediumLocalizationToChrome()
    refreshGoogleAuthTopBarChip()
    pushNativeStateToWebViews()
    broadcastJsEvent(
        "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
    )
}

internal fun MainActivity.bridgeRequestGoogleSignIn() {
    val host = this
    if (!host.isFinishing && !host.isDestroyed) {
        Toast.makeText(host, "Signing in…", Toast.LENGTH_SHORT).show()
    }
    lifecycleScope.launch {
        val result = GoogleSignInManager.signIn(host)
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Google sign-in failed") }
        val payload = obj.toString()
        host.syncAuthResultToChromeAndWebView(payload)
        val isEn = true
        result.onSuccess { user ->
            if (!host.isFinishing && !host.isDestroyed) {
                val name = user.displayName.ifBlank { user.email.ifBlank { if (isEn) "Student" else "छात्र" } }
                host.showActionError(if (isEn) "Welcome, $name!" else "स्वागत है, $name!")
            }
        }
        result.onFailure { err ->
            if (err is GoogleSignInManager.UserCancelledException) return@onFailure
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(
                    if (isEn) "Google sign-in failed: ${err.message ?: "Please try again"}"
                    else "Google साइन इन विफल: ${err.message ?: "पुनः प्रयास करें"}"
                )
            }
        }
    }
}

internal fun MainActivity.bridgeRequestGoogleSignOut() {
    val host = this
    lifecycleScope.launch {
        GoogleSignInManager.signOut(host)
        // Clear WebView localStorage/sessionStorage and cache on sign-out so no session data leaks.
        host.runOnUiThread {
            listOf(host.dashboardWebView, host.revisionWebView, host.testsWebView, host.portalModalWebView).forEach { wv ->
                if (wv != null) {
                    wv.clearCache(true)
                    wv.clearFormData()
                    wv.evaluateJavascript("localStorage.clear(); sessionStorage.clear();", null)
                }
            }
        }
        val payload = GoogleSignInManager.authStateJson(host)
        if (!host.isFinishing && !host.isDestroyed) {
            host.portalStudentChromeOverride = null
            AppPreferences.setPortalGuestModeActive(host, false)
            host.isPortalGuestMode = false
            host.isPreLoginGateActive = GoogleSignInManager.isConfigured()
            if (host.activeTabId != R.id.nav_dashboard) {
                host.switchTab(R.id.nav_dashboard)
            } else {
                host.updateTopBarVisibility()
            }
            host.applyMediumLocalizationToChrome()
            host.refreshGoogleAuthTopBarChip()
            host.pushNativeStateToWebViews()
            host.broadcastJsEvent(
                "if (window.onNativeSignedOut) window.onNativeSignedOut(); if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeSetPreLoginGateActive(active: Boolean) {
    val host = this
    val signedOut = GoogleSignInManager.currentUser(host) == null
    if (signedOut && !host.isPortalGuestMode && AppPreferences.isPortalGuestModeActive(host)) {
        host.isPortalGuestMode = true
    }
    val shouldLock = active && signedOut && !host.isPortalGuestMode
    if (host.isPreLoginGateActive != shouldLock) {
        host.isPreLoginGateActive = shouldLock
        if (shouldLock && host.activeTabId != R.id.nav_dashboard) {
            host.switchTab(R.id.nav_dashboard)
        } else {
            host.updateTopBarVisibility()
        }
    }
}

internal fun MainActivity.bridgeSetGuestModeActive(active: Boolean) {
    val host = this
    val signedOut = GoogleSignInManager.currentUser(host) == null
    val nextGuest = active && signedOut
    val nextPreLoginGate = !nextGuest && GoogleSignInManager.isConfigured() && signedOut
    val prefGuest = AppPreferences.isPortalGuestModeActive(host)
    if (host.isPortalGuestMode == nextGuest &&
        host.isPreLoginGateActive == nextPreLoginGate &&
        prefGuest == nextGuest
    ) {
        return
    }
    AppPreferences.setPortalGuestModeActive(host, nextGuest)
    host.isPortalGuestMode = nextGuest
    host.isPreLoginGateActive = nextPreLoginGate
    host.updateTopBarVisibility()
    host.applyMediumLocalizationToChrome()
    host.refreshGoogleAuthTopBarChip()
    host.pushNativeStateToWebViews()
}

internal fun MainActivity.bridgeTriggerAutoGoogleOneTap() {
    val host = this
    if (host.autoOneTapAttemptedThisSession || !GoogleSignInManager.isConfigured() || GoogleSignInManager.currentUser(host) != null) {
        return
    }
    host.autoOneTapAttemptedThisSession = true
    lifecycleScope.launch {
        val result = GoogleSignInManager.autoPromptOneTap(host)
        if (result.isSuccess && !host.isFinishing && !host.isDestroyed) {
            val payload = GoogleSignInManager.authStateJson(host)
            host.syncAuthResultToChromeAndWebView(payload)
            val isEn = true
            result.getOrNull()?.let { user ->
                val name = user.displayName.ifBlank { user.email.ifBlank { if (isEn) "Student" else "छात्र" } }
                host.showActionError(if (isEn) "Welcome, $name!" else "स्वागत है, $name!")
            }
        }
    }
}

internal fun MainActivity.bridgeDismissRecentLoginHint() {
    val host = this
    AppPreferences.clearRecentLoginIdentity(host)
    val payload = GoogleSignInManager.authStateJson(host)
    host.broadcastJsEvent(
        "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
    )
}

internal fun MainActivity.bridgeSetPolicyConsentAccepted(accepted: Boolean) {
    AppPreferences.setPolicyConsentAccepted(this, accepted)
}

internal fun MainActivity.bridgeRequestEmailPasswordSignIn(email: String?, password: String?) {
    bridgeEmailPasswordAuth(email, password, signUp = false)
}

internal fun MainActivity.bridgeRequestEmailPasswordSignUp(email: String?, password: String?) {
    bridgeEmailPasswordAuth(email, password, signUp = true)
}

private fun MainActivity.bridgeEmailPasswordAuth(email: String?, password: String?, signUp: Boolean) {
    val host = this
    val cleanEmail = email.orEmpty().trim()
    val cleanPassword = password.orEmpty()
    if (!host.isFinishing && !host.isDestroyed) {
        Toast.makeText(host, if (signUp) "Creating account…" else "Signing in…", Toast.LENGTH_SHORT).show()
    }
    lifecycleScope.launch {
        val result = if (signUp) {
            GoogleSignInManager.signUpWithEmailPassword(host, cleanEmail, cleanPassword)
        } else {
            GoogleSignInManager.signInWithEmailPassword(host, cleanEmail, cleanPassword)
        }
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Email sign-in failed") }
        val payload = obj.toString()
        host.syncAuthResultToChromeAndWebView(payload)
        result.onSuccess { user ->
            if (!host.isFinishing && !host.isDestroyed) {
                val isEn = true
                val name = user.email.ifBlank { if (isEn) "Student" else "छात्र" }
                host.showActionError(if (isEn) "Welcome, $name!" else "स्वागत है, $name!")
            }
        }
    }
}

internal fun MainActivity.bridgeRequestPhoneSendCode(phone: String?) {
    val host = this
    if (!host.isFinishing && !host.isDestroyed) {
        Toast.makeText(host, "Sending OTP…", Toast.LENGTH_SHORT).show()
    }
    lifecycleScope.launch {
        val result = GoogleSignInManager.sendPhoneVerificationCode(host, phone.orEmpty())
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        if (result.isSuccess && GoogleSignInManager.currentUser(host) == null) {
            obj.put("phoneStep", "code_sent")
        }
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Failed to send OTP") }
        val payload = obj.toString()
        if (!host.isFinishing && !host.isDestroyed) {
            if (GoogleSignInManager.currentUser(host) != null) {
                host.syncAuthResultToChromeAndWebView(payload)
            } else {
                host.refreshGoogleAuthTopBarChip()
                host.broadcastJsEvent(
                    "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
                )
            }
        }
        result.onSuccess {
            if (GoogleSignInManager.currentUser(host) != null &&
                !host.isFinishing && !host.isDestroyed
            ) {
                host.showActionError("Phone sign-in successful.")
            }
        }
    }
}

internal fun MainActivity.bridgeRequestPhoneVerifyCode(code: String?) {
    val host = this
    if (!host.isFinishing && !host.isDestroyed) {
        Toast.makeText(host, "Verifying OTP…", Toast.LENGTH_SHORT).show()
    }
    lifecycleScope.launch {
        val result = GoogleSignInManager.verifyPhoneCode(host, code.orEmpty())
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "OTP verification failed") }
        val payload = obj.toString()
        host.syncAuthResultToChromeAndWebView(payload)
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Phone sign-in successful.")
            }
        }
    }
}

internal fun MainActivity.bridgeSendPasswordResetEmail(email: String?) {
    val host = this
    lifecycleScope.launch {
        val result = GoogleSignInManager.sendPasswordResetEmail(host, email.orEmpty())
        if (!host.isFinishing && !host.isDestroyed) {
            val ok = result.isSuccess
            val msg = if (ok) {
                "Password reset email sent — please check your inbox."
            } else {
                result.exceptionOrNull()?.message ?: "Could not send password reset email. Please try again."
            }
            host.broadcastJsEvent(
                "if (window.onNativePasswordResetResult) window.onNativePasswordResetResult($ok, ${JSONObject.quote(msg)});"
            )
        }
    }
}

internal fun MainActivity.bridgeLinkEmailPassword(email: String?, password: String?) {
    val host = this
    lifecycleScope.launch {
        val result = GoogleSignInManager.linkEmailPassword(host, email.orEmpty(), password.orEmpty())
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        if (result.isSuccess) obj.put("linkedProvider", "password")
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Failed to link email and password") }
        val payload = obj.toString()
        if (!host.isFinishing && !host.isDestroyed) {
            host.portalStudentChromeOverride = null
            host.updateTopBarVisibility()
            host.applyMediumLocalizationToChrome()
            host.refreshGoogleAuthTopBarChip()
            host.pushNativeStateToWebViews()
            host.broadcastJsEvent(
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Email and password linked to your account.")
            }
        }
    }
}

internal fun MainActivity.bridgeUpdatePassword(newPassword: String?) {
    val host = this
    lifecycleScope.launch {
        val result = GoogleSignInManager.updatePassword(newPassword.orEmpty())
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        if (result.isSuccess) obj.put("passwordUpdated", true)
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Failed to update password") }
        val payload = obj.toString()
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Password updated.")
            }
        }
    }
}

internal fun MainActivity.bridgeSendPhoneLinkCode(phone: String?) {
    val host = this
    lifecycleScope.launch {
        GoogleSignInManager.sendPhoneLinkCode(
            activity = host,
            phoneRaw = phone.orEmpty(),
            onAutoVerified = { result ->
                val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
                    .getOrDefault(JSONObject())
                if (result.isSuccess) obj.put("linkedProvider", "phone")
                result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Failed to link phone number") }
                val payload = obj.toString()
                if (!host.isFinishing && !host.isDestroyed) {
                    host.refreshGoogleAuthTopBarChip()
                    host.pushNativeStateToWebViews()
                    host.broadcastJsEvent(
                        "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
                    )
                }
            },
            onCodeSent = {
                val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
                    .getOrDefault(JSONObject())
                obj.put("phoneLinkStep", "code_sent")
                val payload = obj.toString()
                if (!host.isFinishing && !host.isDestroyed) {
                    host.broadcastJsEvent(
                        "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
                    )
                }
            },
            onFailed = { err ->
                val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
                    .getOrDefault(JSONObject())
                obj.put("error", err)
                val payload = obj.toString()
                if (!host.isFinishing && !host.isDestroyed) {
                    host.broadcastJsEvent(
                        "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
                    )
                }
            }
        )
    }
}

internal fun MainActivity.bridgeVerifyPhoneLinkCode(code: String?) {
    val host = this
    lifecycleScope.launch {
        val result = GoogleSignInManager.verifyPhoneLinkCode(host, code.orEmpty())
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        if (result.isSuccess) obj.put("linkedProvider", "phone")
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Failed to verify phone OTP") }
        val payload = obj.toString()
        if (!host.isFinishing && !host.isDestroyed) {
            host.portalStudentChromeOverride = null
            host.updateTopBarVisibility()
            host.applyMediumLocalizationToChrome()
            host.refreshGoogleAuthTopBarChip()
            host.pushNativeStateToWebViews()
            host.broadcastJsEvent(
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Phone number verified and linked.")
            }
        }
    }
}

internal fun MainActivity.bridgeUnlinkProvider(providerId: String?) {
    val host = this
    lifecycleScope.launch {
        val result = GoogleSignInManager.unlinkProvider(host, providerId.orEmpty())
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Failed to unlink provider") }
        val payload = obj.toString()
        if (!host.isFinishing && !host.isDestroyed) {
            host.portalStudentChromeOverride = null
            host.updateTopBarVisibility()
            host.applyMediumLocalizationToChrome()
            host.refreshGoogleAuthTopBarChip()
            host.pushNativeStateToWebViews()
            host.broadcastJsEvent(
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeSyncCloudVault(localPayloadJson: String?) {
    val host = this
    lifecycleScope.launch {
        val result = com.abhyasos.prep.CloudVaultSyncManager.syncProgress(host, localPayloadJson.orEmpty())
        result.onSuccess { mergedJson ->
            if (!host.isFinishing && !host.isDestroyed) {
                host.broadcastJsEvent(
                    "if (window.onNativeCloudVaultSynced) window.onNativeCloudVaultSynced(${JSONObject.quote(mergedJson)});"
                )
            }
        }
    }
}

internal fun MainActivity.bridgeFetchCommunityGroups(callbackId: String?) {
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "groups_main" }
    lifecycleScope.launch(Dispatchers.IO) {
        val res = fetchPhpJson("/api/v1/community/groups").toString()
        broadcastJsEvent(
            "if (window.onNativeCommunityGroupsResult) window.onNativeCommunityGroupsResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(res)});"
        )
    }
}

internal fun MainActivity.bridgeFetchCommunityMessages(
    callbackId: String?,
    groupId: Int?,
    parentId: Int?,
    scope: String?,
    district: String?
) {
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "community_msgs" }
    val safeGroup = (groupId ?: 0).takeIf { it > 0 }?.toString() ?: "0"
    val safeParent = (parentId ?: 0).takeIf { it > 0 }?.toString()
    val safeScope = scope.orEmpty().trim().lowercase(Locale.US).ifBlank { "all" }
    val safeDist = district.orEmpty().trim().take(48)
    lifecycleScope.launch(Dispatchers.IO) {
        val parentQuery = if (safeParent != null) "&parent=$safeParent" else ""
        val scopeQuery = URLEncoder.encode(safeScope, "UTF-8")
        val distQuery = if (safeDist.isNotBlank()) "&district=${URLEncoder.encode(safeDist, "UTF-8")}" else ""
        val url = "/api/v1/community/messages?group=$safeGroup$parentQuery&scope=$scopeQuery$distQuery&limit=50"
        val res = fetchPhpJson(url).toString()
        broadcastJsEvent(
            "if (window.onNativeCommunityMessagesResult) window.onNativeCommunityMessagesResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(res)});"
        )
    }
}

internal fun MainActivity.bridgeSendCommunityMessage(
    callbackId: String?,
    groupId: Int?,
    content: String?,
    parentMessageId: Int?,
    imagePath: String?
) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "msg_sent" }
    val gid = (groupId ?: 0).coerceAtLeast(0)
    val contentTrim = content.orEmpty().trim().take(2000)
    val pId = (parentMessageId ?: 0).takeIf { it > 0 }
    val img = imagePath.orEmpty().trim().takeIf { it.isNotEmpty() }
    if (contentTrim.isBlank() && img == null) {
        val res = JSONObject().put("ok", false).put("error", "Message content or an image is required.")
        broadcastJsEvent(
            "if (window.onNativeCommunityMessageSent) window.onNativeCommunityMessageSent(${JSONObject.quote(safeCb)}, ${JSONObject.quote(res.toString())});"
        )
        return
    }
    lifecycleScope.launch(Dispatchers.IO) {
        val res: JSONObject = if (img != null) uploadCommunityMessage(host, gid, contentTrim, pId, img)
        else sendCommunityMessageJson(host, gid, contentTrim, pId, img)
        broadcastJsEvent(
            "if (window.onNativeCommunityMessageSent) window.onNativeCommunityMessageSent(${JSONObject.quote(safeCb)}, ${JSONObject.quote(res.toString())});"
        )
    }
}

/** POST a JSON community message (text only, or a data:-URL image the WebView could not upload as a file). */
private suspend fun sendCommunityMessageJson(
    host: Context,
    groupId: Int,
    content: String,
    parentMessageId: Int?,
    imageUrl: String?
): JSONObject {
    val body = JSONObject().apply {
        put("groupId", groupId)
        put("content", content)
        if (parentMessageId != null) put("parentMessageId", parentMessageId)
        if (imageUrl != null) put("imageUrl", imageUrl)
    }
    val url = if (parentMessageId != null) "/api/v1/community/messages/$parentMessageId/reply" else "/api/v1/community/messages"
    return fetchPhpJsonPost(url, body, host)
}

/** multipart upload of an image message (local file path or data:-URL from the WebView file picker). */
private suspend fun uploadCommunityMessage(
    host: Context,
    groupId: Int,
    content: String,
    parentMessageId: Int?,
    imagePath: String
): JSONObject = withContext(Dispatchers.IO) {
    var conn: HttpURLConnection? = null
    var resolvedPath = imagePath
    var fileName = File(imagePath).name
    var mime = mimeForFile(imagePath)
    var imageBytes: ByteArray? = null
    var tempFile: File? = null
    try {
        if (imagePath.startsWith("data:")) {
            val comma = imagePath.indexOf(',')
            if (comma < 0) throw RuntimeException("Invalid image data")
            val mimeMatch = Regex("data:(image/[^;]+)(?:;base64)?").find(imagePath.substring(0, comma))
            mime = mimeMatch?.groups?.get(1)?.value ?: "image/jpeg"
            val base64 = imagePath.substring(comma + 1)
            imageBytes = android.util.Base64.decode(base64, android.util.Base64.DEFAULT)
            if (imageBytes.size > 8 * 1024 * 1024) throw RuntimeException("Image too large (max 8 MB)")
            val ext = when (mime) { "image/png" -> ".png"; "image/webp" -> ".webp"; else -> ".jpg" }
            tempFile = File(host.cacheDir, "comm_${System.currentTimeMillis()}$ext")
            tempFile.outputStream().use { it.write(imageBytes) }
            resolvedPath = tempFile.absolutePath
            fileName = tempFile.name
        }
        val file = File(resolvedPath)
        if (!file.exists()) throw RuntimeException("Attached image not found")
        val boundary = "AbhyasOS-${UUID.randomUUID()}"
        val url = URL("${AdminPanelManager.PHP_BASE_URL}/api/v1/community/messages")
        conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 20_000
            readTimeout = 30_000
            doOutput = true
            setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
            GoogleSignInManager.ensureFreshIdToken(host)?.let { token ->
                if (token.isNotBlank()) setRequestProperty("Authorization", "Bearer $token")
            }
        }
        val writer = OutputStreamWriter(conn.outputStream, Charsets.UTF_8)
        writer.write("--$boundary\r\n")
        writer.write("Content-Disposition: form-data; name=\"groupId\"\r\n\r\n")
        writer.write("$groupId\r\n")
        writer.write("--$boundary\r\n")
        writer.write("Content-Disposition: form-data; name=\"content\"\r\n\r\n")
        writer.write(content)
        writer.write("\r\n")
        if (parentMessageId != null) {
            writer.write("--$boundary\r\n")
            writer.write("Content-Disposition: form-data; name=\"parentMessageId\"\r\n\r\n")
            writer.write("$parentMessageId\r\n")
        }
        writer.write("--$boundary\r\n")
        writer.write("Content-Disposition: form-data; name=\"image\"; filename=\"$fileName\"\r\n")
        writer.write("Content-Type: $mime\r\n\r\n")
        writer.flush()
        conn.outputStream.use { out ->
            FileInputStream(file).use { input -> input.copyTo(out) }
            out.write("\r\n".toByteArray(Charsets.UTF_8))
        }
        writer.write("--$boundary--\r\n")
        writer.flush()
        if (conn.responseCode !in 200..299) throw RuntimeException("HTTP ${conn.responseCode}")
        val resp = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        runCatching { JSONObject(resp) }.getOrDefault(JSONObject().put("ok", false).put("error", resp.take(200)))
    } catch (e: Exception) {
        JSONObject().put("ok", false).put("error", (e.message ?: "upload failed").take(200))
    } finally {
        conn?.disconnect()
        tempFile?.delete()
    }
}

private fun mimeForFile(path: String): String = when (val ext = path.substringAfterLast('.').lowercase(Locale.US)) {
    "png" -> "image/png"
    "webp" -> "image/webp"
    else -> "image/jpeg"
}

/** Report a message to moderators (POST /api/v1/community/messages/:id/report). */
internal fun MainActivity.bridgeReportCommunityMessage(callbackId: String?, messageId: Int?) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "report_main" }
    val mid = (messageId ?: 0).coerceAtLeast(0)
    if (mid <= 0) {
        val res = JSONObject().put("ok", false).put("error", "Message ID required.")
        broadcastJsEvent(
            "if (window.onNativeCommunityMessageReported) window.onNativeCommunityMessageReported(${JSONObject.quote(safeCb)}, ${JSONObject.quote(res.toString())});"
        )
        return
    }
    lifecycleScope.launch(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        val res: JSONObject = try {
            val url = URL("${AdminPanelManager.PHP_BASE_URL}/api/v1/community/messages/$mid/report")
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8_000
                readTimeout = 8_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                GoogleSignInManager.ensureFreshIdToken(host)?.let { token ->
                    if (token.isNotBlank()) setRequestProperty("Authorization", "Bearer $token")
                }
            }
            conn.outputStream.bufferedWriter(Charsets.UTF_8).use { it.write("{}") }
            if (conn.responseCode !in 200..299) throw RuntimeException("HTTP ${conn.responseCode}")
            conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }.let {
                runCatching { JSONObject(it) }.getOrDefault(JSONObject().put("ok", false).put("error", it.take(200)))
            }
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("error", (e.message ?: "report failed").take(200))
        } finally {
            conn?.disconnect()
        }
        broadcastJsEvent(
            "if (window.onNativeCommunityMessageReported) window.onNativeCommunityMessageReported(${JSONObject.quote(safeCb)}, ${JSONObject.quote(res.toString())});"
        )
    }
}

/** Helper: GET a PHP JSON endpoint and return the parsed JSONObject. */
private suspend fun fetchPhpJson(url: String): JSONObject {
    return withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(AdminPanelManager.PHP_BASE_URL + url).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8_000
                readTimeout = 8_000
            }
            if (conn.responseCode !in 200..299) throw RuntimeException("HTTP ${conn.responseCode}")
            conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }.let { JSONObject(it) }
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("error", (e.message ?: "unknown error").take(200))
        } finally {
            conn?.disconnect()
        }
    }
}

/** Helper: POST a JSON body to a PHP endpoint and return the parsed JSONObject. */
private suspend fun fetchPhpJsonPost(
    url: String,
    body: JSONObject,
    context: Context
): JSONObject {
    return withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(AdminPanelManager.PHP_BASE_URL + url).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8_000
                readTimeout = 8_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
            }
            // Attach auth token if user is signed in
            GoogleSignInManager.ensureFreshIdToken(context)?.let { token ->
                if (token.isNotBlank()) conn.setRequestProperty("Authorization", "Bearer $token")
            }
            conn.outputStream.bufferedWriter(Charsets.UTF_8).use { it.write(body.toString()) }
            if (conn.responseCode !in 200..299) throw RuntimeException("HTTP ${conn.responseCode}")
            conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }.let { JSONObject(it) }
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("error", (e.message ?: "unknown error").take(200))
        } finally {
            conn?.disconnect()
        }
    }
}
