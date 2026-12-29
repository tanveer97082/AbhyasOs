package com.abhyasos.prep

import android.app.Activity
import android.content.Intent
import org.json.JSONObject

/**
 * Launches the full-screen Student Profile & Account screen (replacing the legacy
 * bottom-sheet profile dialog).
 */
internal fun MainActivity.openStudentProfileScreen() {
    if (isPreLoginGateActive || isFinishing || isDestroyed) return
    val intent = Intent(this, StudentProfileActivity::class.java)
    studentProfileLauncher.launch(intent)
}

internal fun MainActivity.showStudentProfileDialog() {
    openStudentProfileScreen()
}

internal fun MainActivity.handleStudentProfileActivityResult(resultCode: Int, data: Intent?) {
    if (isFinishing || isDestroyed) return
    val action = data?.getStringExtra(StudentProfileActivity.EXTRA_ACTION).orEmpty()

    if (action == StudentProfileActivity.ACTION_SIGNED_OUT) {
        portalStudentChromeOverride = null
        AppPreferences.setPortalGuestModeActive(this, false)
        isPortalGuestMode = false
        isPreLoginGateActive = GoogleSignInManager.isConfigured()
        if (activeTabId != R.id.nav_dashboard) {
            switchTab(R.id.nav_dashboard)
        } else {
            updateTopBarVisibility()
        }
        applyMediumLocalizationToChrome()
        refreshGoogleAuthTopBarChip()
        pushNativeStateToWebViews()
        val payload = GoogleSignInManager.authStateJson(this)
        broadcastJsEvent(
            "if (window.onNativeSignedOut) window.onNativeSignedOut(); " +
                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
        )
        return
    }

    if (action == StudentProfileActivity.ACTION_OPEN_AUTH) {
        openAccountAuthFlow()
        return
    }

    if (resultCode == Activity.RESULT_OK || action == StudentProfileActivity.ACTION_SAVED) {
        val savedMedium = AppPreferences.getStudyMedium(this)
        val savedLangSubject = AppPreferences.getActiveLanguageSubject(this)
        activeLanguageSubject = savedLangSubject
        printState = printState.copy(studyMedium = savedMedium)
        ExamCountdownWidgetProvider.updateAllWidgets(this)
        applyLiveThemeToUi()
        applyMediumLocalizationToChrome()
        refreshGoogleAuthTopBarChip()
        refreshOfficialNoticesBadgeAsync()
        renderNotesSubjectsLanding()
        if (notesLevel == NotesLevel.UNITS) {
            renderNotesUnitsBrowser()
        }
        pushNativeStateToWebViews()
        if (dashboardWebViewReady) {
            dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
        }
    }
}
