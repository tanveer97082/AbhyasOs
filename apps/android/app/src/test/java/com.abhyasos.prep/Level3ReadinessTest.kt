package com.abhyasos.prep

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Pure-JVM unit tests for Part 2 Level 3 (Android 15/16 readiness & UX):
 * - Manifest `android:enableOnBackInvokedCallback="true"`
 * - Edge-to-edge (`enableEdgeToEdgeForTheme` before `setContentView`), cutout, and API < 35 bar-color guards
 * - Predictive back state management in `MainActivityThemeAndChrome`
 * - `FloatingAiTutorService` `POST_NOTIFICATIONS`, `SYSTEM_ALERT_WINDOW`, `onTimeout`, and bounds clamping
 */
class Level3ReadinessTest {

    private fun resolveAppDir(): File {
        val candidates = listOf(
            File("."),
            File("app"),
            File("apps/android/app")
        )
        return candidates.firstOrNull { File(it, "src/main/AndroidManifest.xml").isFile }
            ?: error("Could not locate apps/android/app directory from ${File(".").absolutePath}")
    }

    private fun readAppFile(relativePath: String): String {
        val file = File(resolveAppDir(), relativePath)
        assertTrue("Expected file to exist: ${file.path}", file.isFile)
        return file.readText()
    }

    @Test
    fun manifestEnablesPredictiveBackAndSpecialUseFgs() {
        val manifest = readAppFile("src/main/AndroidManifest.xml")
        assertTrue(
            "AndroidManifest.xml must enable predictive back via android:enableOnBackInvokedCallback=\"true\"",
            manifest.contains("android:enableOnBackInvokedCallback=\"true\"")
        )
        assertTrue(
            "FloatingAiTutorService must declare foregroundServiceType=\"specialUse\"",
            manifest.contains("android:foregroundServiceType=\"specialUse\"")
        )
    }

    @Test
    fun allActivitiesEnableEdgeToEdgeBeforeSetContentViewWithCutoutInsets() {
        val mainActivity = readAppFile("src/main/java/com.abhyasos.prep/MainActivity.kt")
        val settingsActivity = readAppFile("src/main/java/com.abhyasos.prep/SettingsActivity.kt")
        val studentProfileActivity = readAppFile("src/main/java/com.abhyasos.prep/StudentProfileActivity.kt")
        val crashReportActivity = readAppFile("src/main/java/com.abhyasos.prep/CrashReportActivity.kt")
        val onlineAiClassActivity = readAppFile("src/main/java/com.abhyasos.prep/OnlineAiClassActivity.kt")
        val systemBarInsets = readAppFile("src/main/java/com.abhyasos.prep/SystemBarInsets.kt")

        listOf(
            "MainActivity" to mainActivity,
            "SettingsActivity" to settingsActivity,
            "StudentProfileActivity" to studentProfileActivity,
            "CrashReportActivity" to crashReportActivity,
            "OnlineAiClassActivity" to onlineAiClassActivity
        ).forEach { (name, source) ->
            val edgeIdx = source.indexOf("SystemBarInsets.enableEdgeToEdgeForTheme(this)")
            val setContentIdx = source.indexOf("setContentView(")
            assertTrue("$name must call SystemBarInsets.enableEdgeToEdgeForTheme(this)", edgeIdx >= 0)
            assertTrue("$name must call setContentView(...)", setContentIdx >= 0)
            assertTrue(
                "$name must enable edge-to-edge before setContentView(...)",
                edgeIdx < setContentIdx
            )
        }

        assertTrue(
            "CrashReportActivity must apply inset padding via SystemBarInsets.applyContainer",
            crashReportActivity.contains("SystemBarInsets.applyContainer(")
        )
        assertTrue(
            "SystemBarInsets must configure displayCutout() insets",
            systemBarInsets.contains("WindowInsetsCompat.Type.displayCutout()")
        )
        assertTrue(
            "SystemBarInsets must configure ime() insets",
            systemBarInsets.contains("WindowInsetsCompat.Type.ime()")
        )
        assertTrue(
            "SystemBarInsets must configure LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS on API 30+",
            systemBarInsets.contains("LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS")
        )
        assertTrue(
            "SystemBarInsets must guard deprecated statusBarColor/navigationBarColor below API 35",
            systemBarInsets.contains("Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM")
        )
    }

    @Test
    fun mainActivityBackHandlerManagesPredictiveBackEnabledStateAndDialogs() {
        val chrome = readAppFile("src/main/java/com.abhyasos.prep/main/MainActivityThemeAndChrome.kt")
        assertTrue(
            "MainActivityThemeAndChrome must expose shouldInterceptBackPress()",
            chrome.contains("fun MainActivity.shouldInterceptBackPress()")
        )
        assertTrue(
            "MainActivityThemeAndChrome must toggle backPressedCallback.isEnabled via updateBackCallbackState()",
            chrome.contains("backPressedCallback?.isEnabled = shouldInterceptBackPress()")
        )
        listOf(
            "navDrawerDialog",
            "screenCropDialog",
            "inAppTutorDialog",
            "activeStudioDialog",
            "activeInAppPdfDialog",
            "canGoBack()"
        ).forEach { token ->
            assertTrue("Back handler must account for $token", chrome.contains(token))
        }
    }

    @Test
    fun floatingAiTutorServiceHardensPermissionsFgsStartAndTimeout() {
        val serviceSrc = readAppFile("src/main/java/com.abhyasos.prep/FloatingAiTutorService.kt")
        assertTrue(
            "FloatingAiTutorService must check POST_NOTIFICATIONS permission",
            serviceSrc.contains("Manifest.permission.POST_NOTIFICATIONS")
        )
        assertTrue(
            "FloatingAiTutorService must catch ForegroundServiceStartNotAllowedException",
            serviceSrc.contains("ForegroundServiceStartNotAllowedException")
        )
        assertTrue(
            "FloatingAiTutorService must check Settings.canDrawOverlays before overlay mutations",
            serviceSrc.contains("Settings.canDrawOverlays(")
        )
        assertTrue(
            "FloatingAiTutorService must catch WindowManager.BadTokenException",
            serviceSrc.contains("WindowManager.BadTokenException")
        )
        assertTrue(
            "FloatingAiTutorService must override API 34 onTimeout(startId: Int)",
            serviceSrc.contains("override fun onTimeout(startId: Int)")
        )
        assertTrue(
            "FloatingAiTutorService must override API 35 onTimeout(startId: Int, fgsType: Int)",
            serviceSrc.contains("override fun onTimeout(startId: Int, fgsType: Int)")
        )
        assertTrue(
            "FloatingAiTutorService must release idle AI engine cache on timeout/trim",
            serviceSrc.contains("OfflineAiTutorEngine.releaseEngineCacheIfIdle()")
        )
        assertTrue(
            "FloatingAiTutorService must clamp bounds on onConfigurationChanged",
            serviceSrc.contains("override fun onConfigurationChanged(")
        )
        assertFalse(
            "FloatingAiTutorService must not use unguarded updateViewLayout calls",
            serviceSrc.contains("windowManager?.updateViewLayout(rootView")
        )
    }

    @Test
    fun floatingOverlayBoundsClampCleanlyAcrossPortraitAndLandscape() {
        // Landscape compact height should still clamp cleanly without throwing or inverting bounds.
        assertEquals(256, FloatingAiTutorService.clampCardWidthPx(180, screenWidthPx = 1080, minWidthPx = 256))
        assertEquals(1015, FloatingAiTutorService.clampCardWidthPx(1200, screenWidthPx = 1080, minWidthPx = 256))
        assertEquals(110, FloatingAiTutorService.clampOutputHeightPx(80, screenHeightPx = 720, minHeightPx = 110))
        assertEquals(346, FloatingAiTutorService.clampOutputHeightPx(500, screenHeightPx = 720, minHeightPx = 110))

        val (clampedX, clampedY) = FloatingAiTutorService.clampOverlayPosition(
            x = 1500,
            y = 2000,
            overlayWidthPx = 400,
            screenWidthPx = 1080,
            screenHeightPx = 720,
            minTopPx = 48,
            minBottomMarginPx = 128
        )
        assertEquals(680, clampedX)
        assertEquals(592, clampedY)

        val (minX, minY) = FloatingAiTutorService.clampOverlayPosition(
            x = -40,
            y = -10,
            overlayWidthPx = 400,
            screenWidthPx = 1080,
            screenHeightPx = 720,
            minTopPx = 48,
            minBottomMarginPx = 128
        )
        assertEquals(0, minX)
        assertEquals(48, minY)
    }

    @Test
    fun circularTopBarBadgesCutoutThemesAndDashboardIsolation() {
        val topBarXml = readAppFile("src/main/res/layout/include_main_top_bar.xml")
        listOf("btnTopBarTarget", "btnTopBarStreak", "btnTopBarXp", "btnTopBarLeaderboard").forEach { id ->
            val block = topBarXml.substringAfter("android:id=\"@+id/$id\"").substringBefore("/>")
            assertTrue("$id must use 44dp width", block.contains("android:layout_width=\"44dp\""))
            assertTrue("$id must use 48dp touch height", block.contains("android:layout_height=\"48dp\""))
            assertTrue("$id must use 1dp horizontal inset for 42dp visual width", block.contains("android:insetLeft=\"1dp\"") && block.contains("android:insetRight=\"1dp\""))
            assertTrue("$id must use 3dp vertical inset for 42dp visual height", block.contains("android:insetTop=\"3dp\"") && block.contains("android:insetBottom=\"3dp\""))
            assertTrue("$id must use 21dp cornerRadius for 42dp circle", block.contains("app:cornerRadius=\"21dp\""))
        }

        val dayTheme = readAppFile("src/main/res/values/themes.xml")
        val nightTheme = readAppFile("src/main/res/values-night/themes.xml")
        val v30Theme = readAppFile("src/main/res/values-v30/themes.xml")
        listOf("day" to dayTheme, "night" to nightTheme).forEach { (label, xml) ->
            assertTrue("$label theme must set transparent statusBarColor", xml.contains("android:statusBarColor\">@android:color/transparent"))
            assertTrue("$label theme must set windowLayoutInDisplayCutoutMode", xml.contains("windowLayoutInDisplayCutoutMode"))
        }
        assertTrue("API 30+ theme must use always cutout mode", v30Theme.contains(">always<"))

        val navDrawer = readAppFile("src/main/java/com.abhyasos.prep/main/MainActivityNavDrawer.kt")
        val webViewKt = readAppFile("src/main/java/com.abhyasos.prep/main/MainActivityWebView.kt")
        val communityHtml = readAppFile("src/main/assets/portal/community.html")
        val builderKt = readAppFile("src/main/java/com.abhyasos.prep/BuilderActivity.kt")
        val previewKt = readAppFile("src/main/java/com.abhyasos.prep/ThemePreviewActivity.kt")
        assertFalse("Nav drawer must not hijack dashboardWebView with openPortalPath", navDrawer.contains("fun openPortalPath("))
        assertTrue("Nav drawer must use openPortalWebModal for web portal tools", navDrawer.contains("openPortalWebModal(\"/team\""))
        assertTrue("WebView must isolate primary tabs from remote URLs", webViewKt.contains("private fun MainActivity.isAllowedPortalWebModalUrl"))
        assertTrue("community.html must support syncFromNative", communityHtml.contains("window.syncFromNative"))
        assertFalse("community.html must not call blocking alert()", communityHtml.contains("alert("))
        assertTrue("BuilderActivity must enable edge-to-edge", builderKt.contains("SystemBarInsets.enableEdgeToEdgeForTheme(this)"))
        assertTrue("ThemePreviewActivity must enable edge-to-edge", previewKt.contains("SystemBarInsets.enableEdgeToEdgeForTheme(this)"))

        val appPrefsKt = readAppFile("src/main/java/com.abhyasos.prep/AppPreferences.kt")
        val signInMgrKt = readAppFile("src/main/java/com.abhyasos.prep/GoogleSignInManager.kt")
        val mainActivityKt = readAppFile("src/main/java/com.abhyasos.prep/MainActivity.kt")
        val readerNavKt = readAppFile("src/main/java/com.abhyasos.prep/main/MainActivityReaderNavigation.kt")
        val portalJs = readAppFile("src/main/assets/portal/exam_portal.js")
        assertTrue("AppPreferences must persist guest mode", appPrefsKt.contains("fun isPortalGuestModeActive(") && appPrefsKt.contains("fun setPortalGuestModeActive("))
        assertTrue("GoogleSignInManager.authStateJson must report guestMode", signInMgrKt.contains("put(\"guestMode\""))
        assertTrue("MainActivity.onCreate must restore persisted guest mode", mainActivityKt.contains("AppPreferences.isPortalGuestModeActive(this)"))
        assertTrue("buildNativeSyncPayloadJson must include guestMode", readerNavKt.contains("put(\"guestMode\""))
        assertTrue("exam_portal.js must persist portalGuestMode across dashboard reloads", portalJs.contains("PORTAL_GUEST_MODE_KEY"))
    }

    @Test
    fun studentProfilePageAndMinimalNavigationDrawerContract() {
        val manifest = readAppFile("src/main/AndroidManifest.xml")
        assertTrue(
            "AndroidManifest.xml must declare StudentProfileActivity",
            manifest.contains("com.abhyasos.prep.StudentProfileActivity")
        )

        val profileActivityKt = readAppFile("src/main/java/com.abhyasos.prep/StudentProfileActivity.kt")
        assertTrue("StudentProfileActivity must call SystemBarInsets.apply", profileActivityKt.contains("SystemBarInsets.apply("))
        assertTrue("StudentProfileActivity must save profile fields", profileActivityKt.contains("AppPreferences.setStudentName(this"))
        assertTrue("StudentProfileActivity must expose ACTION_OPEN_AUTH", profileActivityKt.contains("ACTION_OPEN_AUTH"))

        val profileDialogKt = readAppFile("src/main/java/com.abhyasos.prep/main/MainActivityProfileDialog.kt")
        assertTrue("openStudentProfileScreen must launch StudentProfileActivity", profileDialogKt.contains("Intent(this, StudentProfileActivity::class.java)"))
        assertFalse("Legacy BottomSheetDialog profile must be replaced", profileDialogKt.contains("BottomSheetDialog"))

        val navDrawerKt = readAppFile("src/main/java/com.abhyasos.prep/main/MainActivityNavDrawer.kt")
        listOf(
            "Notices & System Updates",
            "सूचनाएँ व सिस्टम अपडेट्स",
            "Sign in with Google",
            "Google से साइन इन करें",
            "Reading Theme",
            "पठन थीम",
            "Flashcards",
            "फ़्लैशकार्ड",
            "Print Studio",
            "प्रिंट स्टूडियो"
        ).forEach { removed ->
            assertFalse("Drawer must not contain removed item: $removed", navDrawerKt.contains(removed))
        }
        assertTrue("Drawer guest slot must offer Login / Sign Up", navDrawerKt.contains("Login / Sign Up"))
        assertTrue("Drawer guest slot must invoke openAccountAuthFlow()", navDrawerKt.contains("openAccountAuthFlow()"))
        assertTrue("Drawer student header must open StudentProfileActivity", navDrawerKt.contains("openStudentProfileScreen()"))

        val enStrings = readAppFile("src/main/res/values/strings.xml")
        val hiStrings = readAppFile("src/main/res/values-hi/strings.xml")
        val urStrings = readAppFile("src/main/res/values-ur/strings.xml")
        listOf("student_profile_title", "cd_back_student_profile", "hint_student_name", "btn_save_profile").forEach { key ->
            assertTrue("values/strings.xml must define $key", enStrings.contains("name=\"$key\""))
            assertTrue("values-hi/strings.xml must define $key", hiStrings.contains("name=\"$key\""))
            assertTrue("values-ur/strings.xml must define $key", urStrings.contains("name=\"$key\""))
        }
    }
}
