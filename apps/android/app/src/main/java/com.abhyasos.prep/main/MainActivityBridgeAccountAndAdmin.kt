package com.abhyasos.prep

import android.content.Intent
import android.provider.Settings
import android.webkit.WebView
import org.json.JSONObject
import java.util.Locale

// ---- StudyPortalBridge cloud account + vault dispatch ----

internal fun MainActivity.bridgeDispatchGoogleSignIn(hostWebView: WebView) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeRequestGoogleSignIn()
        }
    }
}

internal fun MainActivity.bridgeConfirmGoogleSignOut(hostWebView: WebView) {
    confirmSensitiveBridgeAction(
        webView = hostWebView,
        requiredTabId = null,
        title = "Sign Out",
        message = "Sign out of your AbhyasOS cloud account on this device?",
        positiveLabel = "Sign Out"
    ) {
        bridgeRequestGoogleSignOut()
    }
}

internal fun MainActivity.bridgeDispatchEmailPasswordSignIn(
    hostWebView: WebView,
    email: String?,
    password: String?
) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeRequestEmailPasswordSignIn(email, password)
        }
    }
}

internal fun MainActivity.bridgeDispatchEmailPasswordSignUp(
    hostWebView: WebView,
    email: String?,
    password: String?
) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeRequestEmailPasswordSignUp(email, password)
        }
    }
}

internal fun MainActivity.bridgeDispatchPhoneSendCode(hostWebView: WebView, phone: String?) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeRequestPhoneSendCode(phone)
        }
    }
}

internal fun MainActivity.bridgeDispatchPhoneVerifyCode(hostWebView: WebView, code: String?) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeRequestPhoneVerifyCode(code)
        }
    }
}

internal fun MainActivity.bridgeDispatchSetPreLoginGateActive(hostWebView: WebView, active: Boolean) {
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            bridgeSetPreLoginGateActive(active)
        }
    }
}

internal fun MainActivity.bridgeDispatchSetGuestModeActive(hostWebView: WebView, active: Boolean) {
    if (isTrustedBridgeWebViewSync(hostWebView)) {
        val allowGuest = active && GoogleSignInManager.currentUser(this) == null
        AppPreferences.setPortalGuestModeActive(this, allowGuest)
        isPortalGuestMode = allowGuest
        isPreLoginGateActive = !allowGuest && GoogleSignInManager.isConfigured() && GoogleSignInManager.currentUser(this) == null
        runOnUiThread {
            bridgeSetGuestModeActive(allowGuest)
        }
    }
}

internal fun MainActivity.bridgeDispatchAutoGoogleOneTap(hostWebView: WebView) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeTriggerAutoGoogleOneTap()
        }
    }
}

internal fun MainActivity.bridgeDispatchDismissRecentLoginHint(hostWebView: WebView) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeDismissRecentLoginHint()
        }
    }
}

internal fun MainActivity.bridgeDispatchPasswordResetEmail(hostWebView: WebView, email: String?) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeSendPasswordResetEmail(email)
        }
    }
}

internal fun MainActivity.bridgeDispatchLinkEmailPassword(
    hostWebView: WebView,
    email: String?,
    password: String?
) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeLinkEmailPassword(email, password)
        }
    }
}

internal fun MainActivity.bridgeConfirmUpdatePassword(hostWebView: WebView, newPassword: String?) {
    confirmSensitiveBridgeAction(
        webView = hostWebView,
        requiredTabId = null,
        title = "Update Password",
        message = "Change the password for your signed-in account?",
        positiveLabel = "Update",
        onCancelled = {
            val payload = GoogleSignInManager.authStateJson(this)
            broadcastJsEvent(
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
    ) {
        bridgeUpdatePassword(newPassword)
    }
}

internal fun MainActivity.bridgeDispatchSendPhoneLinkCode(hostWebView: WebView, phone: String?) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeSendPhoneLinkCode(phone)
        }
    }
}

internal fun MainActivity.bridgeDispatchVerifyPhoneLinkCode(hostWebView: WebView, code: String?) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeVerifyPhoneLinkCode(code)
        }
    }
}

internal fun MainActivity.bridgeConfirmUnlinkProvider(hostWebView: WebView, providerId: String?) {
    val safeProvider = providerId.orEmpty().trim().ifBlank { "provider" }
    confirmSensitiveBridgeAction(
        webView = hostWebView,
        requiredTabId = null,
        title = "Unlink Sign-In Method",
        message = "Remove $safeProvider from your linked sign-in methods?",
        positiveLabel = "Unlink",
        onCancelled = {
            val payload = GoogleSignInManager.authStateJson(this)
            broadcastJsEvent(
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
            )
        }
    ) {
        bridgeUnlinkProvider(providerId)
    }
}

internal fun MainActivity.bridgeDispatchSyncCloudVault(hostWebView: WebView, localPayloadJson: String?) {
    runOnUiThread {
        if (isTrustedBridgeWebView(hostWebView)) {
            bridgeSyncCloudVault(localPayloadJson)
        }
    }
}

internal fun MainActivity.bridgeDispatchSubmitUninstallRequest(hostWebView: WebView, reason: String?) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            bridgeSubmitUninstallRequest(reason)
        }
    }
}

internal fun MainActivity.bridgeDispatchFetchOwnUninstallLock(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            bridgeFetchOwnUninstallLock()
        }
    }
}

internal fun MainActivity.bridgeDispatchFetchAppConfig(
    hostWebView: WebView,
    docId: String?,
    callbackId: String?
) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            bridgeFetchAppConfig(docId, callbackId)
        }
    }
}

// ---- TestsPortalBridge dispatch ----

internal fun MainActivity.bridgeReturnToDashboardFromDirectTest(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        runUiSafely("Return to Dashboard") {
            isDirectExamFromDashboard = false
            switchTab(R.id.nav_dashboard)
        }
    }
}

internal fun MainActivity.bridgeSetExamMode(hostWebView: WebView, active: Boolean) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) applyExamModeUi(active)
    }
}

internal fun MainActivity.bridgeEnterExamLockMode(
    hostWebView: WebView,
    enableScreenPinning: Boolean,
    enableDnd: Boolean
) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) enterNativeExamLockMode(enableScreenPinning, enableDnd)
    }
}

internal fun MainActivity.bridgeExitExamLockMode(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread { if (isTrustedBridgeWebViewSync(hostWebView) && !isFinishing && !isDestroyed) exitNativeExamLockMode() }
}

internal fun MainActivity.bridgeDispatchOpenInternetConnectivityPanel(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            bridgeOpenInternetConnectivityPanel()
        }
    }
}

internal fun MainActivity.bridgeOpenAirplaneModeSettings(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        suppressExamFocusViolationForPicker = true
        runCatching { startActivity(Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS)) }
            .onFailure { runCatching { startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS)) } }
    }
}

internal fun MainActivity.bridgeOpenDndPermissionSettings(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        suppressExamFocusViolationForPicker = true
        runCatching { startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)) }
    }
}

internal fun MainActivity.bridgeDispatchToggleDndMode(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            bridgeToggleDndMode()
        }
    }
}

internal fun MainActivity.bridgeDispatchEnableDndNow(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            bridgeEnableDndNow()
        }
    }
}

internal fun MainActivity.bridgeDispatchPublishSectionLiveTest(hostWebView: WebView, payloadJson: String?) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView)) {
            bridgePublishSectionLiveTest(payloadJson)
        }
    }
}

// ---- WebAppBridge dashboard, ebooks, OTA & admin dispatch ----

internal fun MainActivity.bridgeDispatchLaunchTestFromDashboard(hostWebView: WebView, configJson: String) {
    if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
    if (!isValidBridgeJsonStructure(configJson, 200_000, expectArray = false)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) {
            bridgeLaunchTestFromDashboard(configJson)
        }
    }
}

internal fun MainActivity.bridgeDispatchDownloadOfficialEbook(
    hostWebView: WebView,
    ebookId: String,
    url: String,
    title: String
) {
    if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
    val cleanId = ebookId.trim()
    if (cleanId.isBlank() || cleanId.contains("..") || cleanId.contains("/") || cleanId.contains("\\") || url.isBlank()) return
    if (!isOfficialEbookUrlAllowed(url.trim())) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) {
            enqueueOfficialEbookDownload(cleanId, url.trim(), title.take(120))
        }
    }
}

internal fun MainActivity.bridgeIsEbookDownloadedSafe(hostWebView: WebView, ebookId: String?): Boolean {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return false
    val safeId = ebookId.orEmpty().trim()
    if (safeId.isBlank() || safeId.contains("..") || safeId.contains("/") || safeId.contains("\\")) return false
    return isOfficialEbookDownloaded(safeId)
}

internal fun MainActivity.bridgeOpenDownloadedEbookSafe(hostWebView: WebView, ebookId: String?): Boolean {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return false
    val safeId = ebookId.orEmpty().trim()
    if (safeId.isBlank() || safeId.contains("..") || safeId.contains("/") || safeId.contains("\\")) return false
    return openOfficialEbookPdf(safeId)
}

internal fun MainActivity.bridgeCloseEbookPdfSession(hostWebView: WebView): Boolean {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return false
    closeActivePdfRendererSession()
    return true
}

internal fun MainActivity.bridgeClearPendingNativeCrash(hostWebView: WebView): Boolean {
    if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return false
    CrashLog.clear(this)
    return true
}

internal fun MainActivity.bridgeConfirmApplyOtaUpdate(hostWebView: WebView) {
    val cancelledPayload = JSONObject()
        .put("status", "CANCELLED")
        .put("message", "Content update cancelled.")
        .toString()
    confirmSensitiveBridgeAction(
        webView = hostWebView,
        requiredTabId = R.id.nav_dashboard,
        title = "Apply Content Update",
        message = "Check for and apply verified offline study content updates now?",
        positiveLabel = "Update Now",
        onCancelled = {
            broadcastJsEvent("if (window.onNativeOtaResult) window.onNativeOtaResult(${JSONObject.quote(cancelledPayload)});")
            dispatchNativeBridgeEvent("OTA_UPDATE_RESULT", cancelledPayload)
        }
    ) {
        bridgeApplyOtaUpdate()
    }
}

internal fun MainActivity.bridgeSetStudentNameFromWeb(hostWebView: WebView, name: String?) {
    if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
    AppPreferences.setStudentName(this, name?.trim().orEmpty().take(36))
    runOnUiThread { if (!isFinishing && !isDestroyed) applyMediumLocalizationToChrome() }
}

internal fun MainActivity.bridgePinExamCountdownWidget(hostWebView: WebView): String {
    if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return "denied"
    return if (ExamCountdownWidgetProvider.requestPinWidget(this)) "pinned" else "fallback"
}

internal fun MainActivity.bridgeDispatchSyncCountdownWidget(hostWebView: WebView, payloadJson: String?) {
    if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
    if (!isValidBridgeJsonStructure(payloadJson.orEmpty(), 16_384, expectArray = false)) return
    bridgeSyncCountdownWidget(payloadJson)
}

internal fun MainActivity.bridgeDispatchApplyOnboardingWizardJson(hostWebView: WebView, payloadJson: String?) {
    if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
    if (!isValidBridgeJsonStructure(payloadJson.orEmpty(), 32_768, expectArray = false)) return
    runOnUiThread {
        if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) {
            bridgeApplyOnboardingWizardJson(payloadJson)
        }
    }
}

internal fun MainActivity.bridgeConfirmCloseActiveLiveTest(hostWebView: WebView) {
    confirmSensitiveBridgeAction(
        webView = hostWebView,
        requiredTabId = R.id.nav_dashboard,
        title = "Close Live Test",
        message = "Close the active live test on the community board?",
        positiveLabel = "Close Test"
    ) {
        bridgeCloseActiveLiveTest()
    }
}

internal fun MainActivity.bridgeDispatchDashboardAdminCall(hostWebView: WebView, action: () -> Unit) {
    runOnUiThread {
        if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
        if (!GoogleSignInManager.isAdmin(this)) {
            showActionError("Admin access denied.")
            return@runOnUiThread
        }
        action()
    }
}

internal fun MainActivity.bridgeConfirmAdminUpdateUserRole(
    hostWebView: WebView,
    uid: String?,
    role: String?
) {
    val safeRole = role.orEmpty().trim().lowercase(Locale.US).ifBlank { "unknown" }
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "Confirm Role Change",
        confirmMessage = "Update this user's role to \"$safeRole\"?",
        positiveLabel = "Update Role"
    ) {
        bridgeAdminUpdateUserRole(uid, role)
    }
}

internal fun MainActivity.bridgeConfirmAdminUpdateCrashStatus(
    hostWebView: WebView,
    reportId: String?,
    status: String?
) {
    val safeStatus = status.orEmpty().trim().ifBlank { "resolved" }
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "Update Crash Report",
        confirmMessage = "Mark crash report status as \"$safeStatus\"?",
        positiveLabel = "Confirm"
    ) {
        bridgeAdminUpdateCrashStatus(reportId, status)
    }
}

internal fun MainActivity.bridgeConfirmAdminEndLiveTest(hostWebView: WebView, testId: String?) {
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "End Live Test",
        confirmMessage = "End this active live test for all students?",
        positiveLabel = "End Test"
    ) {
        bridgeAdminEndLiveTest(testId)
    }
}

internal fun MainActivity.bridgeConfirmAdminPublishLiveTest(hostWebView: WebView, payloadJson: String?) {
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "Publish Live Test",
        confirmMessage = "Publish this live test to all students?",
        positiveLabel = "Publish"
    ) {
        bridgeAdminPublishLiveTest(payloadJson)
    }
}

internal fun MainActivity.bridgeConfirmAdminPublishBroadcast(hostWebView: WebView, payloadJson: String?) {
    val active = runCatching { JSONObject(payloadJson.orEmpty()).optBoolean("active", true) }.getOrDefault(true)
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = if (active) "Send Broadcast Notice" else "Clear Broadcast Notice",
        confirmMessage = if (active) {
            "Send this admin broadcast notice to all users?"
        } else {
            "Clear the active broadcast notice for all users?"
        },
        positiveLabel = if (active) "Broadcast" else "Clear"
    ) {
        bridgeAdminPublishBroadcast(payloadJson)
    }
}

internal fun MainActivity.bridgeConfirmAdminSaveQuestionOverride(hostWebView: WebView, payloadJson: String?) {
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "Save Question Override",
        confirmMessage = "Publish this question override to all students?",
        positiveLabel = "Save"
    ) {
        bridgeAdminSaveQuestionOverride(payloadJson)
    }
}

internal fun MainActivity.bridgeConfirmAdminUpsertDoc(
    hostWebView: WebView,
    relDocPath: String?,
    payloadJson: String?,
    callbackId: String?
) {
    val safePath = relDocPath.orEmpty().trim().take(160)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_write" }
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "Save Cloud Config / Document",
        confirmMessage = "Apply this admin update to \"$safePath\"?",
        positiveLabel = "Save",
        onCancelled = {
            val cancelledJson = JSONObject()
                .put("ok", false)
                .put("path", safePath)
                .put("cancelled", true)
                .put("error", "Action cancelled or denied.")
                .toString()
            broadcastJsEvent(
                "if (window.onNativeAdminWriteResult) window.onNativeAdminWriteResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(safePath)}, ${JSONObject.quote(cancelledJson)});"
            )
        }
    ) {
        bridgeAdminUpsertDoc(relDocPath, payloadJson, callbackId)
    }
}

internal fun MainActivity.bridgeConfirmAdminResolveUninstallRequest(
    hostWebView: WebView,
    uid: String?,
    approve: Boolean,
    callbackId: String?
) {
    val safeUid = uid.orEmpty().trim().take(128)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_uninstall" }
    val relPath = "uninstall_requests/$safeUid"
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = if (approve) "Approve Uninstall Request" else "Reject Uninstall Request",
        confirmMessage = if (approve) {
            "Approve uninstall protection release for student \"$safeUid\"?"
        } else {
            "Reject uninstall protection release for student \"$safeUid\"?"
        },
        positiveLabel = if (approve) "Approve" else "Reject",
        onCancelled = {
            val cancelledJson = JSONObject()
                .put("ok", false)
                .put("uid", safeUid)
                .put("cancelled", true)
                .put("error", "Action cancelled or denied.")
                .toString()
            broadcastJsEvent(
                "if (window.onNativeAdminWriteResult) window.onNativeAdminWriteResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(relPath)}, ${JSONObject.quote(cancelledJson)});"
            )
        }
    ) {
        bridgeAdminResolveUninstallRequest(uid, approve, callbackId)
    }
}

internal fun MainActivity.bridgeConfirmAdminSaveChapterNotes(
    hostWebView: WebView,
    payloadJson: String?,
    callbackId: String?
) {
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_chapter_notes" }
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "Save Chapter Notes",
        confirmMessage = "Publish these chapter notes to the PHP server?",
        positiveLabel = "Save",
        onCancelled = {
            val cancelledJson = JSONObject()
                .put("ok", false)
                .put("op", "save")
                .put("cancelled", true)
                .put("error", "Action cancelled or denied.")
                .toString()
            broadcastJsEvent(
                "if (window.onNativeAdminChapterNotesResult) window.onNativeAdminChapterNotesResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(cancelledJson)});"
            )
        }
    ) {
        bridgeAdminSaveChapterNotes(payloadJson, callbackId)
    }
}
