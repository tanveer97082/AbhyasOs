package com.abhyasos.prep

import android.content.Context
import android.view.LayoutInflater
import android.view.View
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.test.core.app.ApplicationProvider
import com.abhyasos.prep.print.PrintMathSanitizer
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.bottomnavigation.BottomNavigationView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.json.JSONObject
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File

/**
 * JVM + Robolectric XML layout inflation, 7-theme palette, 164-chapter sanitizer,
 * and Admin/Student role chrome isolation tests (zero Android Emulator required).
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33], application = BsebNotesApplication::class)
class XmlAndGlitchRegressionTest {

    private val context: Context
        get() = ApplicationProvider.getApplicationContext()

    @Test
    fun allXmlLayoutsInflateCleanlyWithoutResourceOrAttributeErrors() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).setup()
        val activity = controller.get()
        val inflater = LayoutInflater.from(activity)
        val parent = FrameLayout(activity)

        val layouts = listOf(
            R.layout.activity_main,
            R.layout.activity_settings,
            R.layout.activity_student_profile,
            R.layout.activity_crash_report,
            R.layout.dialog_print_studio,
            R.layout.dialog_searchable_picker,
            R.layout.include_main_top_bar,
            R.layout.include_main_update_banner,
            R.layout.include_notes_subjects_landing,
            R.layout.include_notes_units_browser,
            R.layout.include_notes_reader_stage,
            R.layout.include_ebooks_subjects,
            R.layout.include_ebooks_subpage,
            R.layout.include_settings_appearance,
            R.layout.include_settings_study,
            R.layout.include_settings_reading,
            R.layout.include_settings_ai_tutor,
            R.layout.include_settings_focus_shield,
            R.layout.include_settings_updates,
            R.layout.activity_online_ai_class,
            R.layout.sheet_settings_offline_storage,
            R.layout.sheet_settings_offline_ai,
            R.layout.widget_exam_countdown
        )

        layouts.forEach { layoutRes ->
            val view = inflater.inflate(layoutRes, parent, false)
            assertTrue("Layout $layoutRes must inflate non-null", view != null)
        }
        controller.pause().stop().destroy()
    }

    @Test
    fun allSevenNativeThemesHaveDistinctContrastAndApplyCleanly() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).setup()
        val activity = controller.get()

        val themes = listOf(
            AppThemeMode.AMOLED_DARK,
            AppThemeMode.LIGHT,
            AppThemeMode.CYBER,
            AppThemeMode.EYE_SHIELD,
            AppThemeMode.EDITORIAL,
            AppThemeMode.SEPIA,
            AppThemeMode.MIDNIGHT
        )

        themes.forEach { mode ->
            AppPreferences.setThemeMode(activity, mode)
            val pal = NativeThemePaletteResolver.resolve(activity)
            assertNotEquals("Surface and ink must differ for $mode", pal.surfaceBg, pal.primaryInk)
            assertNotEquals("Panel and ink must differ for $mode", pal.panelBg, pal.primaryInk)
            activity.applyLiveThemeToUi(pushToWebViews = false)
        }

        AppPreferences.setThemeMode(activity, AppThemeMode.AMOLED_DARK)
        controller.pause().stop().destroy()
    }

    @Test
    fun all164ChaptersSanitizeWithoutEscapedTagsOrUnbalancedHtml() {
        // Direct-fetch mode: chapter bodies are no longer shipped in APK
        // assets or downloaded packs (they load live from the PHP server),
        // so this regression reads the committed fixture JSONs directly and
        // runs the same sanitize pipeline over every chapter body.
        val fixturesRoot = listOf(
            File("apps/php/data/notes_data"),
            File("../php/data/notes_data"),
            File("../../apps/php/data/notes_data"),
            File("../../../apps/php/data/notes_data"),
            File("../tests/fixtures/notes_data"),
            File("tests/fixtures/notes_data"),
            File("../../tests/fixtures/notes_data"),
            File("../../../tests/fixtures/notes_data")
        ).firstOrNull { it.isDirectory }
        assertTrue("notes_data fixtures must exist for sanitizer regression", fixturesRoot != null)
        val chapterFiles = fixturesRoot!!.walkTopDown().filter { src ->
            src.isFile && src.extension == "json" &&
                src.parentFile?.name != "practice_bank" &&
                Regex("ch\\d+\\.json").matches(src.name)
        }.sortedBy { it.path }
        var totalChaptersChecked = 0
        chapterFiles.forEach { src ->
            val rel = src.relativeTo(fixturesRoot!!).path.replace('\\', '/')
            val chapter = JSONObject(src.readText(Charsets.UTF_8))
            val html = chapter.optString("fullNotesHtml")
            if (html.isBlank()) return@forEach
            totalChaptersChecked++
            val sanitizedHtml = PrintMathSanitizer.sanitizeMathHtml(html)
            assertFalse(
                "$rel leaked escaped <sup>",
                sanitizedHtml.contains("&lt;sup&gt;", ignoreCase = true)
            )
            assertFalse(
                "$rel leaked escaped math-vec",
                sanitizedHtml.contains("&lt;span class=&quot;math-vec", ignoreCase = true)
            )
            val mcqs = chapter.optJSONArray("mcqs")
            if (mcqs != null && mcqs.length() > 0) {
                val qHtml = PrintMathSanitizer.escapeHtml(mcqs.optJSONObject(0).optString("question"))
                assertFalse(
                    "$rel MCQ1 leaked escaped <sup>",
                    qHtml.contains("&lt;sup&gt;", ignoreCase = true)
                )
                assertFalse(
                    "$rel MCQ1 leaked escaped math-vec",
                    qHtml.contains("&lt;span class=&quot;math-vec", ignoreCase = true)
                )
            }
        }
        assertTrue("Expected at least 140 chapters verified, checked $totalChaptersChecked", totalChaptersChecked >= 140)
    }


    @Test
    fun roleChromeHidesStudentBarsInAdminModeAndRestoresInStudentView() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).setup()
        val activity = controller.get()

        // Admin mode (override false -> non-student chrome)
        activity.portalStudentChromeOverride = false
        activity.updateTopBarVisibility()
        assertFalse(activity.isStudentChromeVisible())
        assertEquals(View.GONE, activity.findViewById<View>(R.id.btnTopBarTarget).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.btnTopBarStreak).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.btnTopBarXp).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.btnTopBarLeaderboard).visibility)
        assertEquals(View.GONE, activity.findViewById<BottomNavigationView>(R.id.bottomNav).visibility)

        // View As Student restores student top badges and bottom nav
        // Note: btnTopBarTarget is intentionally kept GONE in student view (top-bar target icon removed).
        activity.portalStudentChromeOverride = true
        activity.updateTopBarVisibility()
        assertTrue(activity.isStudentChromeVisible())
        assertEquals(View.GONE, activity.findViewById<View>(R.id.btnTopBarTarget).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.btnTopBarStreak).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.btnTopBarXp).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.btnTopBarLeaderboard).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<BottomNavigationView>(R.id.bottomNav).visibility)

        controller.pause().stop().destroy()
    }

    @Test
    fun webViewsUseAppAssetsOriginAndDisableFileAccess() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).setup()
        val activity = controller.get()

        val webViews = listOf(
            "dashboardWebView" to activity.ensureDashboardWebView(),
            "notesWebView" to activity.ensureNotesWebView(),
            "revisionWebView" to activity.ensureRevisionWebView(),
            "testsWebView" to activity.ensureTestsWebView()
        )
        webViews.forEach { (name, wv) ->
            assertTrue("WebView $name must be initialized cleanly", wv != null)
            wv!!
            assertFalse("WebView $name must disable allowFileAccess", wv.settings.allowFileAccess)
            assertFalse("WebView $name must disable allowContentAccess", wv.settings.allowContentAccess)
            @Suppress("DEPRECATION")
            assertFalse("WebView $name must disable allowFileAccessFromFileURLs", wv.settings.allowFileAccessFromFileURLs)
            @Suppress("DEPRECATION")
            assertFalse("WebView $name must disable allowUniversalAccessFromFileURLs", wv.settings.allowUniversalAccessFromFileURLs)
        }

        val portalUrl = activity.examPortalAssetUrl("dashboard")
        assertTrue(
            "Portal URL must use WebViewAssetLoader origin: $portalUrl",
            portalUrl.startsWith("https://appassets.androidplatform.net/assets/exam_portal.html?")
        )
        assertTrue(activity.isAllowedLocalWebViewUrl(portalUrl))
        assertFalse(activity.isAllowedLocalWebViewUrl("file:///android_asset/exam_portal.html"))
        assertFalse(activity.isAllowedLocalWebViewUrl("https://appassets.androidplatform.net/assets/../secret"))
        assertFalse(activity.isAllowedLocalWebViewUrl("https://appassets.androidplatform.net/other/file.html"))
        assertFalse(activity.isAllowedLocalWebViewUrl("http://appassets.androidplatform.net/assets/exam_portal.html"))

        controller.pause().stop().destroy()
    }

    @Test
    fun studentProfileActivityLaunchesAndSavesMinimalProfileCleanly() {
        val controller = Robolectric.buildActivity(StudentProfileActivity::class.java).setup()
        val activity = controller.get()
        assertFalse(activity.isFinishing)

        val etName = activity.findViewById<android.widget.EditText>(R.id.etStudentName)
        val btnSave = activity.findViewById<android.view.View>(R.id.btnSaveStudentProfile)
        assertTrue(etName != null && btnSave != null)

        etName.setText("Aarav Kumar")
        btnSave.performClick()

        assertEquals("Aarav Kumar", AppPreferences.getStudentName(context))
        assertTrue(activity.isFinishing)
        controller.pause().stop().destroy()
    }

    @Test
    fun navigationDrawerRemovesMarkedItemsAndShowsGuestLoginInStudentSlot() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).setup()
        val activity = controller.get()
        activity.isPortalGuestMode = true
        activity.isPreLoginGateActive = false

        activity.showNavigationDrawerDialog()
        val dialog = activity.navDrawerDialog
        assertTrue("Navigation drawer dialog must be showing", dialog != null && dialog.isShowing)

        val texts = mutableListOf<String>()
        fun collectTexts(view: android.view.View?) {
            if (view == null) return
            if (view is android.widget.TextView) {
                val t = view.text?.toString()?.trim().orEmpty()
                if (t.isNotEmpty()) texts.add(t)
            }
            if (view is android.view.ViewGroup) {
                for (i in 0 until view.childCount) {
                    collectTexts(view.getChildAt(i))
                }
            }
        }
        collectTexts(dialog!!.window?.decorView)
        val joined = texts.joinToString("\n")

        // Student slot shows Login / Sign Up when logged out
        assertTrue(
            "Guest header must display Login / Sign Up action",
            joined.contains("Login / Sign Up") || joined.contains("लॉग इन / साइन अप")
        )

        // All 5 removed items must be absent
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
        ).forEach { removedText ->
            assertFalse("Removed item '$removedText' must not appear in drawer", joined.contains(removedText))
        }

        // Core remaining navigation items remain present
        assertTrue(joined.contains("Settings") || joined.contains("सेटिंग्स"))
        assertTrue(joined.contains("Official Feeds") || joined.contains("आधिकारिक फ़ीड्स"))
        assertTrue(joined.contains("Community Chat") || joined.contains("कम्युनिटी चैट"))

        dialog.dismiss()
        controller.pause().stop().destroy()
    }
}
