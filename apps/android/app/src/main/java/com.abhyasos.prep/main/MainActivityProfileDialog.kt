package com.abhyasos.prep

import android.app.Activity
import android.content.Intent
import org.json.JSONObject
import java.util.Locale

/**
 * Launches the full-screen Profile & Account screen (Admin Profile or Student Profile
 * based on active role and requested mode).
 */
internal fun MainActivity.openStudentProfileScreen(forceMode: String? = null) {
    if (isPreLoginGateActive || isFinishing || isDestroyed) return
    val isAdminUser = GoogleSignInManager.isAdmin(this)
    val resolvedRole = GoogleSignInManager.getResolvedUserRole(this).trim().lowercase(Locale.ENGLISH)
    val hasStaff = isAdminUser || resolvedRole in setOf(
        "super_admin", "admin", "tutor", "mentor", "tester", "owner"
    )
    val effectiveRole = portalEffectiveRole.ifBlank { resolvedRole }
    val mode = forceMode ?: if (hasStaff && effectiveRole !in setOf("student", "topper")) {
        StudentProfileActivity.MODE_ADMIN
    } else {
        StudentProfileActivity.MODE_STUDENT
    }
    val intent = Intent(this, StudentProfileActivity::class.java).apply {
        putExtra(StudentProfileActivity.EXTRA_PROFILE_MODE, mode)
    }
    studentProfileLauncher.launch(intent)
}

internal fun MainActivity.openAdminProfileScreen() {
    openStudentProfileScreen(forceMode = StudentProfileActivity.MODE_ADMIN)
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
        val profileMode = data?.getStringExtra(StudentProfileActivity.EXTRA_PROFILE_MODE).orEmpty()
        if (profileMode == StudentProfileActivity.MODE_ADMIN) {
            applyLiveThemeToUi()
            applyMediumLocalizationToChrome()
            refreshGoogleAuthTopBarChip()
            if (dashboardWebViewReady) {
                val defaultHub = AppPreferences.getAdminDefaultHub(this)
                dashboardWebView?.evaluateJavascript(
                    "if (window.__AbhyasOpenAdminHome) window.__AbhyasOpenAdminHome('$defaultHub');",
                    null
                )
            }
            return
        }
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
