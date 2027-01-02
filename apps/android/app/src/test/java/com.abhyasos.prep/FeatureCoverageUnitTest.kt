package com.abhyasos.prep

import com.abhyasos.prep.print.PrintCssBuilder
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Pure-JVM unit and contract tests covering previously untested Android modules:
 * - CrashLog PII/token redaction
 * - AdminPanelFirestoreHelpers anonymized student tag generation
 * - NotesModels PrintOptimizerState column/orientation invariants
 * - Accessibility & theming contrast/night-color XML parity
 * - JS bridge security guard contracts (role checks, trust checks, no runBlocking)
 */
class FeatureCoverageUnitTest {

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
        val f = File(resolveAppDir(), relativePath)
        assertTrue("Expected file to exist: ${f.path}", f.isFile)
        return f.readText(Charsets.UTF_8)
    }

    @Test
    fun crashLogRedactsBearerTokensUrlsUidsAndEmails() {
        val raw = "Failed GET https://firestore.googleapis.com/v1/projects/p/databases/(default)/documents/users/uid123?key=secret " +
            "Authorization: Bearer eyJhbGciOiJSUzI1NiJ9.abc.def user={\"uid\":\"uid123\"} mail=student@example.com"
        val redacted = CrashLog.redactSensitiveText(raw)
        assertFalse(redacted.contains("eyJhbGciOiJSUzI1NiJ9"))
        assertFalse(redacted.contains("uid123"))
        assertFalse(redacted.contains("student@example.com"))
        assertFalse(redacted.contains("key=secret"))
        assertTrue(redacted.contains("Bearer <redacted>"))
        assertTrue(redacted.contains("<redacted-email>"))
        assertEquals("", CrashLog.redactSensitiveText(""))
    }

    @Test
    fun adminFirestoreHelpersProduceDeterministicAnonymizedStudentTags() {
        val tagA1 = AdminPanelFirestoreHelpers.anonymizedStudentTag("user_abc_123")
        val tagA2 = AdminPanelFirestoreHelpers.anonymizedStudentTag("user_abc_123")
        val tagB = AdminPanelFirestoreHelpers.anonymizedStudentTag("user_xyz_999")
        assertEquals(tagA1, tagA2)
        assertNotEquals(tagA1, tagB)
        assertTrue("Tag must match STU-XXXXXX format: $tagA1", Regex("^STU-[0-9A-F]{6}$").matches(tagA1))
    }

    @Test
    fun printOptimizerStateEnforcesColumnAndOrientationBounds() {
        val portrait3Col = PrintOptimizerState(columnCount = 3, orientation = PageOrientation.PORTRAIT)
        assertFalse(portrait3Col.isLandscape)
        assertEquals(2, portrait3Col.effectiveColumns)

        val landscape3Col = PrintOptimizerState(columnCount = 3, orientation = PageOrientation.LANDSCAPE)
        assertTrue(landscape3Col.isLandscape)
        assertEquals(3, landscape3Col.effectiveColumns)

        val singleCol = PrintOptimizerState(columnCount = 1, orientation = PageOrientation.LANDSCAPE)
        assertEquals(1, singleCol.effectiveColumns)
    }

    @Test
    fun themeXmlsEnforceSystemBarContrastAndNightColorParity() {
        val themeFiles = listOf(
            "src/main/res/values/themes.xml",
            "src/main/res/values-night/themes.xml",
            "src/main/res/values-v30/themes.xml",
            "src/main/res/values-night-v30/themes.xml"
        )
        for (path in themeFiles) {
            val xml = readAppFile(path)
            assertTrue("$path must enforce status bar contrast", xml.contains("android:enforceStatusBarContrast") && xml.contains(">true<"))
            assertTrue("$path must enforce navigation bar contrast", xml.contains("android:enforceNavigationBarContrast") && xml.contains(">true<"))
            assertFalse("$path must not disable contrast enforcement", xml.contains(">false<"))
        }

        val dayColors = readAppFile("src/main/res/values/colors.xml")
        val nightColors = readAppFile("src/main/res/values-night/colors.xml")
        val colorNameRx = Regex("""<color\s+name="([^"]+)"""")
        val dayNames = colorNameRx.findAll(dayColors).map { it.groupValues[1] }.toSet()
        val nightNames = colorNameRx.findAll(nightColors).map { it.groupValues[1] }.toSet()
        val missingNight = dayNames - nightNames
        assertTrue("values-night/colors.xml missing colors: $missingNight", missingNight.isEmpty())
    }

    @Test
    fun bridgeSecurityGuardsEnforceAdminRoleTrustAndNonBlockingDispatch() {
        val mainActivitySrc = readAppFile("src/main/java/com.abhyasos.prep/MainActivity.kt")
        val accountAndAdminSrc = readAppFile("src/main/java/com.abhyasos.prep/main/MainActivityBridgeAccountAndAdmin.kt")
        val dispatchSrc = readAppFile("src/main/java/com.abhyasos.prep/main/MainActivityBridgeDispatch.kt")
        val communityBridgeSrc = readAppFile("src/main/java/com.abhyasos.prep/main/bridge/BridgeProfileFocusAndCommunity.kt")

        assertFalse("MainActivityBridgeDispatch.kt must not use runBlocking", dispatchSrc.contains("runBlocking"))

        val adminDispatchBlock = accountAndAdminSrc.substringAfter("fun MainActivity.bridgeDispatchDashboardAdminCall(").substringBefore("\ninternal fun ")
        assertTrue(
            "bridgeDispatchDashboardAdminCall must enforce GoogleSignInManager.isAdmin",
            adminDispatchBlock.contains("GoogleSignInManager.isAdmin(this)")
        )

        val exitExamBlock = accountAndAdminSrc.substringAfter("fun MainActivity.bridgeExitExamLockMode(").substringBefore("\ninternal fun ")
        assertTrue(
            "bridgeExitExamLockMode must verify trusted WebView",
            exitExamBlock.contains("isTrustedBridgeWebViewSync(hostWebView)")
        )

        val publishLiveTestBlock = communityBridgeSrc.substringAfter("fun MainActivity.bridgePublishSectionLiveTest(").substringBefore("\ninternal fun ")
        assertTrue(
            "bridgePublishSectionLiveTest must enforce GoogleSignInManager.isAdmin",
            publishLiveTestBlock.contains("GoogleSignInManager.isAdmin(this)")
        )

        listOf(
            "fun setFeatureControlsJson(",
            "fun adminTriggerBackup(",
            "fun adminInspectStudent(",
            "fun adminCreateDemoAccount(",
            "fun adminListCollection(",
            "fun adminUpdateContentStatus("
        ).forEach { sig ->
            val methodBody = mainActivitySrc.substringAfter(sig).substringBefore("@JavascriptInterface")
            assertTrue("$sig must delegate through bridgeRunVerifiedAdminAction", methodBody.contains("bridgeRunVerifiedAdminAction"))
        }

        assertFalse(
            "BridgeProfileFocusAndCommunity must not use java.util.Base64 (requires API 26, minSdk is 24)",
            communityBridgeSrc.contains("java.util.Base64")
        )
    }

    @Test
    fun digitalWellbeingFocusIndexAndVerdictsHandleEdgeCases() {
        assertEquals(50, DigitalWellbeingAnalyzer.focusIndex(0L, 0L))
        assertEquals("No usage data yet", DigitalWellbeingAnalyzer.verdictFor(50, 0L, 0L))
        assertEquals(75, DigitalWellbeingAnalyzer.focusIndex(900_000L, 300_000L))
        assertTrue(DigitalWellbeingAnalyzer.verdictFor(75, 900_000L, 300_000L).contains("Focused Learner"))
        assertTrue(DigitalWellbeingAnalyzer.verdictFor(45, 450_000L, 550_000L).contains("Moderate Distraction"))
        assertTrue(DigitalWellbeingAnalyzer.verdictFor(20, 200_000L, 800_000L).contains("High Time-Pass Alert"))
    }

    @Test
    fun printCssBuilderSelectsCorrectFontsAndPageSize() {
        val urduCss = PrintCssBuilder.buildCss(
            state = PrintOptimizerState(orientation = PageOrientation.LANDSCAPE, columnCount = 3),
            cssPxPerMmX = 3.78f,
            cssPxPerMmY = 3.78f,
            isUrdu = true,
            useHandwritten = false
        )
        assertTrue(urduCss.contains("Noto Nastaliq Urdu"))
        assertTrue(urduCss.contains("A4 landscape"))

        val handwrittenCss = PrintCssBuilder.buildCss(
            state = PrintOptimizerState(orientation = PageOrientation.PORTRAIT),
            cssPxPerMmX = 3.78f,
            cssPxPerMmY = 3.78f,
            isUrdu = false,
            useHandwritten = true
        )
        assertTrue(handwrittenCss.contains("'Kalam'"))
        assertTrue(handwrittenCss.contains("A4 portrait"))
    }

    @Test
    fun googleSignInRestHelpersMapCommonErrorsCleanly() {
        assertEquals(
            "Incorrect email or password.",
            GoogleSignInRestHelpers.friendlyAuthError(IllegalStateException("INVALID_LOGIN_CREDENTIALS"))
        )
        assertEquals(
            "This email is already registered. Please sign in instead.",
            GoogleSignInRestHelpers.friendlyAuthError(IllegalStateException("EMAIL_EXISTS"))
        )
        assertTrue(
            GoogleSignInRestHelpers.friendlyAuthError(IllegalStateException("TOO_MANY_ATTEMPTS"))
                .contains("Too many attempts")
        )
    }

    @Test
    fun stringsXmlHasCompleteHindiTranslationParity() {
        val en = readAppFile("src/main/res/values/strings.xml")
        val hi = readAppFile("src/main/res/values-hi/strings.xml")
        val rx = Regex("""<string\s+name="([^"]+)"([^>]*)>""")
        val hiKeys = rx.findAll(hi).map { it.groupValues[1] }.toSet()
        val missing = rx.findAll(en)
            .filter { !it.groupValues[2].contains("""translatable="false"""") }
            .map { it.groupValues[1] }
            .filter { it !in hiKeys }
            .toList()
        assertTrue("values-hi/strings.xml missing translations: $missing", missing.isEmpty())
    }
}
