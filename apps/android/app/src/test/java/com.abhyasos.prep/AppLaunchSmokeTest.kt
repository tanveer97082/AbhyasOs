package com.abhyasos.prep

import android.content.ComponentCallbacks2
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.google.android.material.bottomnavigation.BottomNavigationView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * Automated JVM + Robolectric launch and offline integrity tests.
 * Runs in GitHub Actions CI (`./gradlew testDebugUnitTest`) to verify cold-launch
 * stability, bundled study data availability, and keystore recovery before APK release.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33], application = BsebNotesApplication::class)
class AppLaunchSmokeTest {

    private val context: Context
        get() = ApplicationProvider.getApplicationContext()

    @Test
    fun bundledNotesAndSubjectsIndexArePresentOffline() {
        assertTrue(
            "Bundled notes_data/subjects_index.json must exist inside the APK assets",
            try { context.assets.open("notes_data/subjects_index.json").use { true } } catch (e: Exception) { false }
        )
        val repo = NotesRepository(context)
        val subjects = repo.getSubjectSummaries()
        assertEquals(
            "Expected 97 subjects across classes 6-12 (BSEB/CBSE Science, Commerce, Humanities + unified Science 10 + Social Science/Sanskrit)",
            97,
            subjects.size,
        )
        val expectedIds = setOf(
            "biology", "physics", "chemistry", "mathematics", "hindi", "english", "urdu",
            "biology10", "physics10", "chemistry10", "mathematics10", "hindi10", "english10", "urdu10", "science10",
            "biologycb11", "physicscb11", "chemistrycb11", "mathematicscb11", "englishcb11", "hindicb11", "urducb11",
            "biologybseb11", "physicsbseb11", "chemistrybseb11", "mathematicsbseb11", "englishbseb11", "hindibseb11", "urdubseb11",
            "biology6", "physics6", "chemistry6", "mathematics6", "hindi6", "english6", "urdu6",
            "biology7", "physics7", "chemistry7", "mathematics7", "hindi7", "english7", "urdu7",
            "biology8", "physics8", "chemistry8", "mathematics8", "hindi8", "english8", "urdu8",
            "biology9", "physics9", "chemistry9", "mathematics9", "hindi9", "english9", "urdu9",
            "socialscience6", "sanskrit6", "socialscience7", "sanskrit7", "socialscience8", "sanskrit8",
            "socialscience9", "sanskrit9", "socialscience10", "sanskrit10",
            "physicscb12", "chemistrycb12", "mathematicscb12", "biologycb12", "hindicb12", "englishcb12", "urducb12",
            "history11", "politicalscience11", "economics11", "history12", "politicalscience12", "economics12",
            "accountancy11", "businessstudies11", "accountancy12", "businessstudies12",
            "accountancycb11", "businessstudiescb11", "accountancycb12", "businessstudiescb12",
            "historycb12", "politicalsciencecb12", "economicscb12",
            "geography12", "geographycb12", "psychology12", "psychologycb12", "sociology12", "sociologycb12"
        )
        assertEquals(expectedIds, subjects.map { it.id }.toSet())

        subjects.forEach { summary ->
            assertTrue("${summary.id} must have units", summary.units.isNotEmpty())
            assertTrue("${summary.id} must have chapterSummaries", summary.chapterSummaries.isNotEmpty())
        }
        // Post-seed-shrink: chapter bodies are fetched live from the PHP
        // server by the portal, not shipped in APK assets — native loading
        // must not crash when a body is absent locally.
        val first = subjects.first()
        val loaded = repo.getSubjectFull(first.id, setOf(first.chapterSummaries.first().id))
        assertTrue("getSubjectFull must not crash post-shrink", loaded.chapters.size <= 1)
    }

    @Test
    fun encryptedPrefsOpensOrRecoversWithoutCrashing() {
        val prefs = EncryptedAuthPrefs.openEncryptedPrefsSafely(context, "abhyasos_test_safe_prefs")
        // In Robolectric AndroidKeyStore may be stubbed or backed; either way must not throw
        assertFalse(GoogleSignInManager.isAdmin(context))
        assertEquals("student", GoogleSignInManager.getResolvedUserRole(context))
        // Clean up test prefs if created
        if (prefs != null) {
            prefs.edit().clear().apply()
        }
    }

    @Test
    fun mainActivityColdLaunchesAndSwitchesAllTabsCleanly() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).setup()
        val activity = controller.get()
        assertNotNull(activity)
        assertFalse(activity.isFinishing)

        val bottomNav = activity.findViewById<BottomNavigationView>(R.id.bottomNav)
        assertNotNull("BottomNavigationView must be present on launch", bottomNav)
        assertEquals(5, bottomNav.menu.size())

        // Lazy WebView creation: only default dashboard tab WebView boots on cold launch.
        assertNotNull("dashboardWebView must boot lazily at startup", activity.dashboardWebView)
        assertNull("notesWebView must remain null until reader opens", activity.notesWebView)
        assertNull("revisionWebView must remain null until revision tab opens", activity.revisionWebView)
        assertNull("testsWebView must remain null until tests tab opens", activity.testsWebView)

        // Predictive back: disabled at Dashboard root so Android 14+ back-to-home animation works,
        // enabled whenever user navigates into another tab or sub-level.
        assertFalse("Back callback must be disabled at Dashboard root", activity.backPressedCallback?.isEnabled == true)

        bottomNav.selectedItemId = R.id.nav_notes
        assertTrue("Back callback must be enabled on Notes tab", activity.backPressedCallback?.isEnabled == true)
        assertNull("notesWebView remains null on A4 subject grid", activity.notesWebView)
        bottomNav.selectedItemId = R.id.nav_revision
        assertTrue("Back callback must be enabled on Revision tab", activity.backPressedCallback?.isEnabled == true)
        assertNotNull("revisionWebView boots lazily when revision tab is visited", activity.revisionWebView)
        bottomNav.selectedItemId = R.id.nav_tests
        assertTrue("Back callback must be enabled on Tests tab", activity.backPressedCallback?.isEnabled == true)
        assertNotNull("testsWebView boots lazily when tests tab is visited", activity.testsWebView)
        bottomNav.selectedItemId = R.id.nav_community
        assertTrue("Back callback must be enabled on Community tab", activity.backPressedCallback?.isEnabled == true)
        assertNotNull("dashboardWebView hosts the Community tab", activity.dashboardWebView)
        bottomNav.selectedItemId = R.id.nav_dashboard
        assertFalse("Back callback must disable again upon returning to Dashboard root", activity.backPressedCallback?.isEnabled == true)
        assertFalse(activity.isFinishing)

        // Memory trim pressure releases inactive tab WebViews while preserving active tab WebView.
        activity.onTrimMemory(ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW)
        assertNotNull("Active dashboardWebView should remain alive during moderate trim", activity.dashboardWebView)
        assertNull("Inactive revisionWebView should be released on memory trim", activity.revisionWebView)
        assertNull("Inactive testsWebView should be released on memory trim", activity.testsWebView)

        controller.pause().stop().destroy()
    }

    @Test
    fun settingsAndCrashActivitiesLaunchCleanly() {
        val settingsCtrl = Robolectric.buildActivity(SettingsActivity::class.java).setup()
        assertFalse(settingsCtrl.get().isFinishing)
        settingsCtrl.pause().stop().destroy()

        val profileCtrl = Robolectric.buildActivity(StudentProfileActivity::class.java).setup()
        assertFalse(profileCtrl.get().isFinishing)
        profileCtrl.pause().stop().destroy()

        val crashCtrl = Robolectric.buildActivity(CrashReportActivity::class.java).setup()
        assertFalse(crashCtrl.get().isFinishing)
        crashCtrl.pause().stop().destroy()
    }
}
