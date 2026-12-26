package com.bseb.revisionnotes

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
        val mainActivity = readAppFile("src/main/java/com/bseb/revisionnotes/MainActivity.kt")
        val settingsActivity = readAppFile("src/main/java/com/bseb/revisionnotes/SettingsActivity.kt")
        val crashReportActivity = readAppFile("src/main/java/com/bseb/revisionnotes/CrashReportActivity.kt")
        val systemBarInsets = readAppFile("src/main/java/com/bseb/revisionnotes/SystemBarInsets.kt")

        listOf(
            "MainActivity" to mainActivity,
            "SettingsActivity" to settingsActivity,
            "CrashReportActivity" to crashReportActivity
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
        val chrome = readAppFile("src/main/java/com/bseb/revisionnotes/main/MainActivityThemeAndChrome.kt")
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
        val serviceSrc = readAppFile("src/main/java/com/bseb/revisionnotes/FloatingAiTutorService.kt")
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
}
