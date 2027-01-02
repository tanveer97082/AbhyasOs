package com.abhyasos.prep

import android.webkit.WebView
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.CoroutineName
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

internal fun isValidBridgeJsonStructure(raw: String, maxLen: Int, expectArray: Boolean? = null): Boolean {
    val s = raw.trim()
    if (s.isEmpty() || s.length > maxLen) return false
    return when (expectArray) {
        true -> runCatching { JSONArray(s) }.isSuccess
        false -> runCatching { JSONObject(s) }.isSuccess
        null -> (s.startsWith("{") && runCatching { JSONObject(s) }.isSuccess) ||
            (s.startsWith("[") && runCatching { JSONArray(s) }.isSuccess)
    }
}

internal fun MainActivity.bridgePickDiagramImage(hostWebView: WebView, slotId: String?) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val cleanSlot = slotId.orEmpty().trim().take(80)
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        runUiSafely("Choose diagram image") {
            if (cleanSlot.isBlank()) {
                showActionError("This diagram slot is unavailable.")
                return@runUiSafely
            }
            pendingDiagramSlotId = cleanSlot
            imagePickerLauncher.launch("image/*")
        }
    }
}

internal fun MainActivity.bridgeSetThemeMode(hostWebView: WebView, modeValue: String?): String {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return ""
    val chosen = AppThemeMode.fromPref(modeValue)
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        if (AppPreferences.getThemeMode(this) != chosen) {
            // setDefaultNightMode() auto-recreates the Activity, so onCreate() will
            // re-apply the theme. Do not apply here on the soon-to-be-destroyed instance.
            AppPreferences.setThemeMode(this, chosen)
        }
    }
    return chosen.prefValue
}

internal fun MainActivity.bridgeSyncRoleChrome(
    hostWebView: WebView,
    effectiveRole: String?,
    demoStudentActive: Boolean
) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val cleanRole = effectiveRole?.trim()?.lowercase(Locale.US).orEmpty()
    val showStudent = demoStudentActive || cleanRole == "student" || cleanRole == "topper" || cleanRole.isBlank()
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        if (portalStudentChromeOverride != showStudent) {
            portalStudentChromeOverride = showStudent
            if (!showStudent && activeTabId != R.id.nav_dashboard) {
                switchTab(R.id.nav_dashboard)
            } else {
                updateTopBarVisibility()
                applyMediumLocalizationToChrome()
            }
        }
    }
}

internal fun MainActivity.bridgeSaveQuickRevisionJson(hostWebView: WebView, json: String) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    if (isValidBridgeJsonStructure(json, 2_000_000, expectArray = null)) {
        AppPreferences.saveQuickRevisionJson(this, json)
    }
}

internal fun MainActivity.bridgeDispatchPrintCustomHtml(
    hostWebView: WebView,
    html: String,
    jobName: String
) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            bridgePrintCustomHtmlDocument(html, jobName.take(80))
        }
    }
}

internal fun MainActivity.bridgeSaveAnalyticsJson(hostWebView: WebView, json: String) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    if (!isValidBridgeJsonStructure(json, 2_000_000, expectArray = false)) return
    AppPreferences.saveAnalyticsJson(this, json)
    if (hostWebView !== dashboardWebView) {
        runOnUiThread {
            if (!isFinishing && !isDestroyed && dashboardWebViewReady) {
                dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
            }
        }
    }
}

internal fun MainActivity.bridgeRemoveBookmark(
    hostWebView: WebView,
    subjectId: String,
    chapterId: Int
) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val cleanSubject = subjectId.trim().take(48)
    if (cleanSubject.isBlank() || chapterId <= 0) return
    AppPreferences.removeChapterBookmark(this, cleanSubject, chapterId)
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        updateBookmarkButtonUi()
        if (dashboardWebViewReady && hostWebView !== dashboardWebView) {
            dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
        }
    }
}

internal fun MainActivity.bridgeSaveCompletedChaptersJson(hostWebView: WebView, json: String) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    if (!isValidBridgeJsonStructure(json, 500_000, expectArray = null)) return
    AppPreferences.saveCompletedChaptersJson(this, json)
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        updateCompleteChapterButtonUi()
        if (notesLevel == NotesLevel.SUBJECTS) renderNotesSubjectsLanding()
        if (notesLevel == NotesLevel.UNITS) renderNotesUnitsBrowser()
        if (dashboardWebViewReady && hostWebView !== dashboardWebView) {
            dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
        }
    }
}

internal fun MainActivity.bridgeSaveSavedQuestionsJson(hostWebView: WebView, json: String) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    if (isValidBridgeJsonStructure(json, 2_000_000, expectArray = true)) {
        AppPreferences.saveSavedQuestionsJson(this, json)
    }
}

internal fun MainActivity.bridgeOpenChapterNotes(
    hostWebView: WebView,
    subjectId: String,
    chapterId: Int
) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val cleanSub = subjectId.trim().take(48)
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        activeScope = ExportScope.SINGLE
        loadSubject(cleanSub, initialChapterId = chapterId.coerceAtLeast(1), switchToNotes = true)
    }
}

internal fun MainActivity.bridgeOpenRevisionTab(
    hostWebView: WebView,
    subjectId: String,
    chapterId: Int
) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val cleanSub = subjectId.trim().take(48)
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        runUiSafely("Open Quick Revision") {
            switchTab(R.id.nav_revision)
            if (revisionWebViewReady) dispatchRevisionContextJs(cleanSub, chapterId.coerceAtLeast(1))
            else pendingRevisionContext = cleanSub to chapterId.coerceAtLeast(1)
        }
    }
}

internal fun MainActivity.bridgeOpenSettingsFromWeb(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        runUiSafely("Open Settings") { openSettingsScreen() }
    }
}

internal fun MainActivity.bridgeOpenNoticesFromWeb(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        runUiSafely("Open Official Board Notices") { showOfficialBsebNoticesDrawer() }
    }
}

internal fun MainActivity.bridgeHandlePrintActiveWebView(hostWebView: WebView, title: String?) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgePrintActiveWebView(title)
        }
    }
}

internal fun MainActivity.bridgeDownloadA4PdfFromWeb(hostWebView: WebView) {
    runOnUiThread {
        if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
        runUiSafely("Download A4 PDF") { runWhenNotesReady { triggerA4SaveExport() } }
    }
}

internal fun MainActivity.bridgeConfirmShareA4Pdf(hostWebView: WebView) {
    confirmSensitiveBridgeAction(
        webView = hostWebView,
        requiredTabId = null,
        title = "Share Notes PDF",
        message = "Export and share the current A4 notes PDF with another app?",
        positiveLabel = "Share PDF"
    ) {
        runUiSafely("Share Notes PDF") { runWhenNotesReady { triggerA4ShareExport() } }
    }
}

internal fun MainActivity.bridgeHandleSaveSilentPdf(hostWebView: WebView, fileName: String) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeSaveSilentPdf(fileName)
        }
    }
}

internal fun MainActivity.bridgeHandleSaveCustomSilentPdf(
    hostWebView: WebView,
    html: String,
    fileName: String
) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeSaveCustomSilentPdf(html, fileName)
        }
    }
}

internal fun MainActivity.bridgeConfirmSharePdfFile(hostWebView: WebView, fileName: String) {
    val safeName = sanitizeBridgePdfName(fileName, "Notes_A4.pdf")
    confirmSensitiveBridgeAction(
        webView = hostWebView,
        requiredTabId = null,
        title = "Share PDF File",
        message = "Export and share \"$safeName\" with another app?",
        positiveLabel = "Share PDF"
    ) {
        bridgeSharePdfFile(fileName)
    }
}

internal fun MainActivity.bridgeCaptureAndRecognizeAnswer(hostWebView: WebView, callbackId: String?) {
    val safeCallback = callbackId.orEmpty().ifBlank { "answer_ocr" }
    runOnUiThread {
        if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
        suppressExamFocusViolationForPicker = true
        runUiSafely("Scan answer with ML Kit OCR") { showOcrSourcePicker(safeCallback) }
    }
}

internal fun MainActivity.bridgeCaptureScreenAreaOcr(
    hostWebView: WebView,
    leftRatio: Float,
    topRatio: Float,
    widthRatio: Float,
    heightRatio: Float
) {
    runOnUiThread {
        if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
        runUiSafely("Scan selected screen area") {
            captureCroppedScreenAreaAndRunOcr(leftRatio, topRatio, widthRatio, heightRatio)
        }
    }
}

internal fun MainActivity.bridgeStartVoiceDictation(
    hostWebView: WebView,
    callbackId: String?,
    langCode: String?
) {
    val safeCb = callbackId.orEmpty().ifBlank { "voice_subj" }
    val safeLang = langCode.orEmpty().ifBlank { "hi-IN" }
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            startNativeVoiceDictation(safeCb, safeLang)
        }
    }
}

internal fun MainActivity.bridgeStopVoiceDictation() {
    runOnUiThread { if (!isFinishing && !isDestroyed) stopNativeVoiceDictation(notifyJs = true) }
}

internal fun MainActivity.bridgeGetOfflineAiModelStatus(hostWebView: WebView): String {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
    return try {
        OfflineAiTutorEngine.getStatusJson(this)
    } catch (_: Exception) {
        """{"state":"RULE_BASED_ACTIVE","statusLabel":"Ready · Rule-Based Active","progress":0}"""
    }
}

internal fun MainActivity.bridgeGetPhoneFocusState(hostWebView: WebView): String {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
    return try {
        DigitalWellbeingAnalyzer.buildPhoneFocusStateJson(this)
    } catch (_: Exception) {
        "{}"
    }
}

internal fun MainActivity.bridgeStopSpeaking(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    OfflineTtsManager.stop()
    broadcastJsEvent("if (window.onNativeTtsState) window.onNativeTtsState(false);")
}

internal fun MainActivity.bridgeSaveCustomFlashcardsJson(hostWebView: WebView, json: String?) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val raw = json.orEmpty()
    if (isValidBridgeJsonStructure(raw, 2_000_000, expectArray = true)) {
        AppPreferences.saveCustomFlashcardsJson(this, raw)
    }
}

internal fun MainActivity.bridgeOpenNavigationDrawer(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView) || binding.rootContainer == null) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            runUiSafely("Open Navigation Drawer") { showNavigationDrawerDialog() }
        }
    }
}

internal fun MainActivity.bridgeUpdateTopBarTargetBadge(hostWebView: WebView, done: Int, total: Int) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val todayKey = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("Asia/Kolkata")
    }.format(Date())
    AppPreferences.setWidgetTargetDoneCount(this, todayKey, done.coerceIn(0, 100))
    runOnUiThread { if (!isFinishing && !isDestroyed) refreshTopBarTargetBadge(done, total) }
}

internal fun MainActivity.bridgeUpdateTopBarStreakBadge(hostWebView: WebView, days: Int) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (!isFinishing && !isDestroyed) refreshTopBarStreakBadgeValue(days)
    }
}

internal fun MainActivity.bridgeUpdateTopBarXpBadge(hostWebView: WebView, totalXp: Int) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (!isFinishing && !isDestroyed) refreshTopBarXpBadge(totalXp)
    }
}

internal fun MainActivity.bridgeOpenStudentProfile(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            runUiSafely("Open Student Profile") { showStudentProfileDialog() }
        }
    }
}

internal fun MainActivity.bridgeGetUpdateRouterConfigJson(hostWebView: WebView): String {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
    val saved = AppPreferences.getUpdateRouterJson(this)
    if (saved.isNotBlank()) return saved
    return runCatching {
        assets.open("update_router.json").use { it.readBytes().toString(Charsets.UTF_8) }
    }.getOrDefault("{}")
}

internal fun MainActivity.bridgeGetFirebaseIdToken(hostWebView: WebView): String {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return ""
    val cached = EncryptedAuthPrefs.getString(this, AppPreferences.KEY_GOOGLE_ID_TOKEN)
    val expiryMs = EncryptedAuthPrefs.getLong(this, AppPreferences.KEY_GOOGLE_EXPIRY_MS)
    if (cached.isNotBlank() && expiryMs > System.currentTimeMillis() + 60_000L) {
        return cached
    }
    // Token is stale or missing — refresh synchronously with a bounded timeout so
    // callers never receive an expired token.
    return runBlocking(Dispatchers.IO + CoroutineName("bridgeGetFirebaseIdToken")) {
        runCatching {
            withTimeoutOrNull(5_000L) {
                GoogleSignInManager.ensureFreshIdToken(this@bridgeGetFirebaseIdToken)
            }
        }.getOrDefault(cached).orEmpty().ifBlank { cached }
    }
}

internal fun MainActivity.bridgeSetFeatureControlsJson(hostWebView: WebView, payloadJson: String?) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    if (!isValidBridgeJsonStructure(payloadJson.orEmpty(), 65_536, expectArray = false)) return
    AppPreferences.setFeatureControlsJson(this, payloadJson.orEmpty())
}
