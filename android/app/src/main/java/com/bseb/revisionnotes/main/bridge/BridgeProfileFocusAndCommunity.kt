package com.bseb.revisionnotes

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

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
                @Suppress("DEPRECATION")
                run {
                    window.statusBarColor = liveExamStatusBarOverride!!
                    window.navigationBarColor = liveExamStatusBarOverride!!
                }
                WindowInsetsControllerCompat(window, binding.rootContainer).apply {
                    isAppearanceLightStatusBars = isLightTheme
                    isAppearanceLightNavigationBars = isLightTheme
                }
            } else {
                val chosen = AppThemeMode.fromPref(rawId)
                if (AppPreferences.getThemeMode(host) != chosen) {
                    AppPreferences.setThemeMode(host, chosen)
                }
                applyLiveThemeToUi(pushToWebViews = false)
                if (parsedColor != null) {
                    @Suppress("DEPRECATION")
                    run {
                        window.statusBarColor = parsedColor
                        window.navigationBarColor = parsedColor
                    }
                    WindowInsetsControllerCompat(window, binding.rootContainer).apply {
                        isAppearanceLightStatusBars = isLightTheme
                        isAppearanceLightNavigationBars = isLightTheme
                    }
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

internal fun MainActivity.bridgeRequestGoogleSignIn() {
    val host = this
    lifecycleScope.launch {
        val result = GoogleSignInManager.signIn(host)
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Google sign-in failed") }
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
        result.onSuccess { user ->
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(
                    "Welcome, ${user.displayName.ifBlank { user.email.ifBlank { "Student" } }}!"
                )
            }
        }
        result.onFailure { err ->
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Google sign-in failed: ${err.message ?: "Please try again"}")
            }
        }
    }
}

internal fun MainActivity.bridgeRequestGoogleSignOut() {
    val host = this
    lifecycleScope.launch {
        GoogleSignInManager.signOut(host)
        val payload = GoogleSignInManager.authStateJson(host)
        if (!host.isFinishing && !host.isDestroyed) {
            host.portalStudentChromeOverride = null
            host.updateTopBarVisibility()
            host.applyMediumLocalizationToChrome()
            host.refreshGoogleAuthTopBarChip()
            host.pushNativeStateToWebViews()
            host.broadcastJsEvent(
                "if (window.onNativeSignedOut) window.onNativeSignedOut(); if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
    }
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
        result.onSuccess { user ->
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Welcome, ${user.email.ifBlank { "Student" }}!")
            }
        }
    }
}

internal fun MainActivity.bridgeRequestPhoneSendCode(phone: String?) {
    val host = this
    lifecycleScope.launch {
        val result = GoogleSignInManager.sendPhoneVerificationCode(host, phone.orEmpty())
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        if (result.isSuccess && GoogleSignInManager.currentUser(host) == null) {
            obj.put("phoneStep", "code_sent")
        }
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "OTP bhejna fail hua") }
        val payload = obj.toString()
        if (!host.isFinishing && !host.isDestroyed) {
            host.refreshGoogleAuthTopBarChip()
            if (GoogleSignInManager.currentUser(host) != null) host.pushNativeStateToWebViews()
            host.broadcastJsEvent(
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
        result.onSuccess {
            if (GoogleSignInManager.currentUser(host) != null &&
                !host.isFinishing && !host.isDestroyed
            ) {
                host.showActionError("Phone sign-in ho gaya!")
            }
        }
    }
}

internal fun MainActivity.bridgeRequestPhoneVerifyCode(code: String?) {
    val host = this
    lifecycleScope.launch {
        val result = GoogleSignInManager.verifyPhoneCode(host, code.orEmpty())
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "OTP verify fail hua") }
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
                host.showActionError("Phone sign-in ho gaya!")
            }
        }
    }
}

internal fun MainActivity.bridgeRequestEmailLinkSignIn(email: String?) {
    val host = this
    lifecycleScope.launch {
        val result = GoogleSignInManager.sendEmailLinkSignIn(host, email.orEmpty())
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(host)) }
            .getOrDefault(JSONObject())
        if (result.isSuccess) obj.put("emailLinkSent", true)
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Email link bhejna fail hua") }
        val payload = obj.toString()
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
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
                "Password reset email bhej diya — apna inbox check karo."
            } else {
                result.exceptionOrNull()?.message ?: "Password reset email nahi bhej paya. Dobara try karo."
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
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Email/password link fail hua") }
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
                host.showActionError("Email aur password account se link ho gaya!")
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
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Password update fail hua") }
        val payload = obj.toString()
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Password update ho gaya!")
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
                result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Phone link fail hua") }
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
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Phone OTP verify fail hua") }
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
                host.showActionError("Phone number verify aur link ho gaya!")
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
        result.exceptionOrNull()?.let { obj.put("error", it.message ?: "Unlink fail hua") }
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
        val result = com.bseb.revisionnotes.CloudVaultSyncManager.syncProgress(host, localPayloadJson.orEmpty())
        result.onSuccess { mergedJson ->
            if (!host.isFinishing && !host.isDestroyed) {
                host.broadcastJsEvent(
                    "if (window.onNativeCloudVaultSynced) window.onNativeCloudVaultSynced(${JSONObject.quote(mergedJson)});"
                )
            }
        }
    }
}

internal fun MainActivity.bridgeAdminFetchDashboard() {
    val host = this
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.fetchDashboardData(host)
        val payload = result.getOrElse {
            JSONObject().put(
                "error",
                com.bseb.revisionnotes.AdminPanelManager.formatFirestoreErrorForUi(
                    it,
                    "Admin data load fail hua"
                )
            ).toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminData) window.onNativeAdminData(${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminInspectStudent(uid: String?) {
    val host = this
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.inspectStudentVault(host, uid.orEmpty())
        val payload = result.getOrElse {
            JSONObject().put(
                "error",
                com.bseb.revisionnotes.AdminPanelManager.formatFirestoreErrorForUi(
                    it,
                    "Student vault load fail hua"
                )
            ).toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminStudentVault) window.onNativeAdminStudentVault(${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminUpdateUserRole(uid: String?, role: String?) {
    val host = this
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.updateUserRole(host, uid.orEmpty(), role.orEmpty())
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("User role update ho gaya!")
                bridgeAdminFetchDashboard()
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(
                    com.bseb.revisionnotes.AdminPanelManager.formatFirestoreErrorForUi(
                        it,
                        "Role update fail hua"
                    )
                )
            }
        }
    }
}

internal fun MainActivity.bridgeAdminUpdateCrashStatus(reportId: String?, status: String?) {
    val host = this
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.updateCrashStatus(host, reportId.orEmpty(), status.orEmpty())
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                bridgeAdminFetchDashboard()
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Status update fail hua")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminEndLiveTest(testId: String?) {
    val host = this
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.endLiveTest(host, testId.orEmpty())
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Live test band kar diya gaya!")
                bridgeAdminFetchDashboard()
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Live test band nahi ho paya")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminPublishLiveTest(payloadJson: String?) {
    val host = this
    lifecycleScope.launch {
        val obj = runCatching { JSONObject(payloadJson.orEmpty()) }.getOrDefault(JSONObject())
        val result = com.bseb.revisionnotes.AdminPanelManager.publishLiveTest(
            context = host,
            title = obj.optString("title"),
            subjectId = obj.optString("subjectId", "biology"),
            pattern = obj.optString("pattern", "70m"),
            durationMinutes = obj.optInt("durationMinutes", 60)
        )
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Live Test launch ho gaya!")
                bridgeAdminFetchDashboard()
                val commJson = FirebaseCommunityStore.fetchLiveCommunityState(host).toString()
                host.broadcastJsEvent(
                    "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('admin_sync', ${JSONObject.quote(commJson)});"
                )
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Live test launch fail hua")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminPublishBroadcast(payloadJson: String?) {
    val host = this
    lifecycleScope.launch {
        val obj = runCatching { JSONObject(payloadJson.orEmpty()) }.getOrDefault(JSONObject())
        val active = obj.optBoolean("active", true)
        val result = com.bseb.revisionnotes.AdminPanelManager.publishBroadcastNotice(
            context = host,
            title = obj.optString("title"),
            message = obj.optString("message"),
            active = active
        )
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(if (active) "Admin notification sabhi users ko bhej di gayi!" else "Broadcast notice band kar diya gaya!")
                bridgeAdminFetchDashboard()
                val commJson = FirebaseCommunityStore.fetchLiveCommunityState(host).toString()
                host.broadcastJsEvent(
                    "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('admin_sync', ${JSONObject.quote(commJson)});"
                )
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Notification publish fail hua")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminSaveQuestionOverride(payloadJson: String?) {
    val host = this
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.saveQuestionOverride(host, payloadJson.orEmpty())
        result.onSuccess { overridesJson ->
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Question update save ho gaya!")
                host.broadcastJsEvent(
                    "if (window.onNativeQuestionOverridesUpdated) window.onNativeQuestionOverridesUpdated(${JSONObject.quote(overridesJson)});"
                )
                bridgeAdminFetchDashboard()
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Question save fail hua")
            }
        }
    }
}

internal fun MainActivity.bridgeSubmitUninstallRequest(reason: String?) {
    val host = this
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.submitOwnUninstallRequest(host, reason.orEmpty())
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("error", it.message ?: "Uninstall request submit fail hua")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeUninstallLockUpdate) window.onNativeUninstallLockUpdate(${JSONObject.quote(payload)});"
            )
            result.onSuccess {
                host.showActionError("Uninstall approval request bhej diya gaya!")
            }.onFailure {
                host.showActionError(it.message ?: "Uninstall request submit fail hua")
            }
        }
    }
}

internal fun MainActivity.bridgeFetchOwnUninstallLock() {
    val host = this
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.fetchOwnUninstallLock(host)
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("error", it.message ?: "Uninstall lock status load fail hua")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeUninstallLockUpdate) window.onNativeUninstallLockUpdate(${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeFetchAppConfig(docId: String?, callbackId: String?) {
    val host = this
    val safeDocId = docId.orEmpty().trim().take(64)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "app_config" }
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.fetchAppConfigPublic(host, safeDocId)
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("error", it.message ?: "App config load fail hua")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAppConfigResult) window.onNativeAppConfigResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(safeDocId)}, ${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminListCollection(collectionName: String?, callbackId: String?) {
    val host = this
    val safeCol = collectionName.orEmpty().trim().take(64)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_col" }
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.listCollection(host, safeCol)
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("collection", safeCol)
                .put("error", it.message ?: "Collection load fail hua")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminCollectionResult) window.onNativeAdminCollectionResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(safeCol)}, ${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminUpsertDoc(relDocPath: String?, payloadJson: String?, callbackId: String?) {
    val host = this
    val safePath = relDocPath.orEmpty().trim().take(160)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_write" }
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.upsertDoc(host, safePath, payloadJson.orEmpty())
        val resJson = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("path", safePath)
                .put("error", it.message ?: "Document update fail hua")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminWriteResult) window.onNativeAdminWriteResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(safePath)}, ${JSONObject.quote(resJson)});"
            )
            result.onSuccess {
                host.showActionError("Document update save ho gaya!")
                bridgeAdminFetchDashboard()
            }.onFailure {
                host.showActionError(it.message ?: "Document update fail hua")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminResolveUninstallRequest(uid: String?, approve: Boolean, callbackId: String?) {
    val host = this
    val safeUid = uid.orEmpty().trim().take(128)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_uninstall" }
    val relPath = "uninstall_requests/$safeUid"
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.resolveUninstallRequest(host, safeUid, approve)
        val resJson = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("uid", safeUid)
                .put("error", it.message ?: "Uninstall request update fail hua")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminWriteResult) window.onNativeAdminWriteResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(relPath)}, ${JSONObject.quote(resJson)});"
            )
            result.onSuccess {
                host.showActionError(
                    if (approve) "Uninstall request approve ho gaya!" else "Uninstall request reject ho gaya."
                )
                bridgeAdminFetchDashboard()
            }.onFailure {
                host.showActionError(it.message ?: "Uninstall request update fail hua")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminFetchCustomRoles(callbackId: String?) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "custom_roles" }
    lifecycleScope.launch {
        val result = com.bseb.revisionnotes.AdminPanelManager.fetchCustomRolesAndPolicy(host)
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("error", it.message ?: "Custom roles load fail hua")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeCustomRolesResult) window.onNativeCustomRolesResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload)});"
            )
        }
    }
}


private fun teamJsonValue(v: Any?): Any? {
    return when (v) {
        is JSONObject -> teamJsonToMap(v)
        is JSONArray -> (0 until v.length()).map { idx -> teamJsonValue(v.get(idx)) }
        JSONObject.NULL -> null
        else -> v
    }
}

private fun teamJsonToMap(obj: JSONObject): MutableMap<String, Any?> {
    val out = mutableMapOf<String, Any?>()
    for (key in obj.keys()) {
        out[key] = teamJsonValue(obj.get(key))
    }
    return out
}

internal fun MainActivity.bridgeTeamDocUpsert(collectionName: String?, docId: String?, payloadJson: String?, callbackId: String?) {
    val host = this
    val safeCol = collectionName.orEmpty().trim().take(48)
    val safeDoc = docId.orEmpty().trim().take(64)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "team_doc" }
    fun reply(payload: JSONObject) {
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onTeamRoomResult) window.onTeamRoomResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload.toString())});"
            )
        }
    }
    if ((safeCol != "exam_rooms" && safeCol != "question_reports") || safeDoc.isEmpty()) {
        reply(JSONObject().put("ok", false).put("error", "bad team doc path"))
        return
    }
    lifecycleScope.launch {
        try {
            val data = teamJsonToMap(JSONObject(payloadJson.orEmpty()))
            FirebaseFirestore.getInstance().collection(safeCol).document(safeDoc)
                .set(data, SetOptions.merge())
                .addOnSuccessListener {
                    reply(JSONObject().put("ok", true).put("code", safeDoc))
                }
                .addOnFailureListener { e ->
                    reply(JSONObject().put("ok", false).put("error", e.message ?: "team doc write failed"))
                }
        } catch (e: Exception) {
            reply(JSONObject().put("ok", false).put("error", e.message ?: "team doc write failed"))
        }
    }
}

internal fun MainActivity.bridgeTeamRoomFetch(code: String?, callbackId: String?) {
    val host = this
    val safeCode = code.orEmpty().trim().take(32)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "team_room" }
    fun reply(payload: JSONObject) {
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onTeamRoomResult) window.onTeamRoomResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload.toString())});"
            )
        }
    }
    if (safeCode.isEmpty()) {
        reply(JSONObject().put("ok", false).put("error", "bad code"))
        return
    }
    lifecycleScope.launch {
        try {
            FirebaseFirestore.getInstance().collection("exam_rooms").document(safeCode)
                .get()
                .addOnSuccessListener { snap ->
                    val payload = JSONObject().put("ok", true).put("exists", snap.exists())
                    if (snap.exists()) {
                        payload.put("room", JSONObject(snap.data ?: emptyMap<String, Any>()))
                    }
                    reply(payload)
                }
                .addOnFailureListener { e ->
                    reply(JSONObject().put("ok", false).put("error", e.message ?: "room fetch failed"))
                }
        } catch (e: Exception) {
            reply(JSONObject().put("ok", false).put("error", e.message ?: "room fetch failed"))
        }
    }
}
