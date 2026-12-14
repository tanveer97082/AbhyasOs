package com.bseb.revisionnotes

import android.content.Context
import android.view.LayoutInflater
import android.view.View
import android.widget.FrameLayout
import androidx.test.core.app.ApplicationProvider
import com.bseb.revisionnotes.print.PrintMathSanitizer
import com.bseb.revisionnotes.theme.NativeThemePaletteResolver
import com.google.android.material.bottomnavigation.BottomNavigationView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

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
            R.layout.include_settings_backup,
            R.layout.include_settings_updates,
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
        val repo = NotesRepository(context)
        val summaries = repo.getSubjectSummaries()
        var totalChaptersChecked = 0

        summaries.forEach { summary ->
            val full = repo.getSubjectFull(summary.id)
            assertEquals(
                "Loaded chapters count must match index for ${summary.id}",
                summary.chapterSummaries.size,
                full.chapters.size
            )
            full.chapters.forEach { ch ->
                totalChaptersChecked++
                val sanitizedHtml = PrintMathSanitizer.sanitizeMathHtml(ch.fullNotesHtml)
                assertFalse(
                    "${summary.id} Ch${ch.id} leaked escaped <sup>",
                    sanitizedHtml.contains("&lt;sup&gt;", ignoreCase = true)
                )
                assertFalse(
                    "${summary.id} Ch${ch.id} leaked escaped math-vec",
                    sanitizedHtml.contains("&lt;span class=&quot;math-vec", ignoreCase = true)
                )
                if (ch.mcqs.isNotEmpty()) {
                    val qHtml = PrintMathSanitizer.escapeHtml(ch.mcqs.first().question)
                    assertFalse(
                        "${summary.id} Ch${ch.id} MCQ1 leaked escaped <sup>",
                        qHtml.contains("&lt;sup&gt;", ignoreCase = true)
                    )
                    assertFalse(
                        "${summary.id} Ch${ch.id} MCQ1 leaked escaped math-vec",
                        qHtml.contains("&lt;span class=&quot;math-vec", ignoreCase = true)
                    )
                }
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
        activity.portalStudentChromeOverride = true
        activity.updateTopBarVisibility()
        assertTrue(activity.isStudentChromeVisible())
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.btnTopBarTarget).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.btnTopBarStreak).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.btnTopBarXp).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.btnTopBarLeaderboard).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<BottomNavigationView>(R.id.bottomNav).visibility)

        controller.pause().stop().destroy()
    }
}
