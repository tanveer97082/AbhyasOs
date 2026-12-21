package com.bseb.revisionnotes

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.lang.reflect.Method

/**
 * JVM + Robolectric smoke test: verifies the WebView JavascriptInterface
 * bridge methods exposed by MainActivity exist and are callable.
 *
 * The sync-and-manifest parity script (scripts/sync-and-manifest.mjs, BRIDGE AUDIT)
 * counts 176 bridge methods across all inner classes. This test guards against
 * accidental removal of a bridge method that the portal JS depends on.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33], application = BsebNotesApplication::class)
class BridgeApiExistsTest {

    private val context: Context
        get() = ApplicationProvider.getApplicationContext()

    @Test
    fun mainActivityExposesJavascriptInterfaceBridgeMethods() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).setup()
        val activity = controller.get()
        assertTrue("MainActivity must launch", activity != null && !activity.isFinishing)

        // Collect all @JavascriptInterface-annotated methods. The bridge API
        // lives on MainActivity's inner classes (StudyPortalBridge /
        // TestsPortalBridge / WebAppBridge / NotesReaderBridge), NOT on
        // MainActivity itself — declaredMethods alone finds none.
        fun collectBridgeMethods(clazz: Class<*>): List<Method> {
            val own = clazz.declaredMethods.filter { m ->
                m.isAnnotationPresent(android.webkit.JavascriptInterface::class.java)
            }
            val nested = clazz.declaredClasses.flatMap { collectBridgeMethods(it) }
            return own + nested
        }
        val bridgeMethods = collectBridgeMethods(activity.javaClass)

        assertTrue(
            "Bridge inner classes must expose @JavascriptInterface methods",
            bridgeMethods.isNotEmpty(),
        )

        // Sanity-check that a few core bridge methods exist (portal JS depends on these).
        // Names verified against the actual bridge classes in MainActivity.kt.
        val expectedCore = listOf(
            "launchTestFromDashboard",
            "setThemeMode",
            "syncAppTheme",
            "setStudyMedium",
            "getStudentName",
            "syncCloudVault",
            "requestGoogleSignIn",
            "openRevisionTab",
            "openNotices",
            "returnToDashboardFromDirectTest",
        )
        val methodNames = bridgeMethods.map { it.name }.toSet()
        for (name in expectedCore) {
            assertTrue("Bridge method '$name' must exist on a MainActivity bridge class", name in methodNames)
        }

        controller.pause().stop().destroy()
    }
}
