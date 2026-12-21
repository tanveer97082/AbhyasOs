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

        // Collect all @JavascriptInterface-annotated methods on MainActivity
        val bridgeMethods = activity.javaClass.declaredMethods.filter { m ->
            m.isAnnotationPresent(android.webkit.JavascriptInterface::class.java)
        }

        assertTrue(
            "MainActivity must expose at least one @JavascriptInterface bridge method",
            bridgeMethods.isNotEmpty(),
        )

        // Sanity-check that a few core bridge methods exist (portal JS depends on these)
        val expectedCore = listOf(
            "refreshDashboard",
            "openRevisionContext",
            "startConfiguredTest",
            "setAppTheme",
            "syncFromNative",
            "onNativeGoogleAuthResult",
            "completeEmailLinkSignIn",
            "onNativeCloudVaultSynced",
            "openPortalAccountModal",
            "openUninstallApprovalDialog",
            "openTestHistoryHub",
            "openFormulaPocketSheet",
            "onNativeBridgeEvent",
        )
        val methodNames = bridgeMethods.map { it.name }.toSet()
        for (name in expectedCore) {
            assertTrue("Bridge method '$name' must exist on MainActivity", name in methodNames)
        }

        controller.pause().stop().destroy()
    }
}
