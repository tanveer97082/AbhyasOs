package com.abhyasos.prep

import android.content.Context
import android.graphics.Color
import android.view.View
import androidx.test.core.app.ApplicationProvider
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class SettingsOfflineAndOpenCodeTest {

    private lateinit var context: Context

    @Before
    fun setUp() {
        context = ApplicationProvider.getApplicationContext()
        runBlocking {
            OfflineClassContentManager.clearOfflineClassContent(context)
            OfflineClassContentManager.clearOfflineEbookPdfs(context)
            OfflineClassContentManager.clearTemporaryCacheOnly(context)
        }
        EncryptedAuthPrefs.clearOpenCodeApiKey(context)
    }

    @After
    fun tearDown() {
        runBlocking {
            OfflineClassContentManager.clearOfflineClassContent(context)
            OfflineClassContentManager.clearOfflineEbookPdfs(context)
            OfflineClassContentManager.clearTemporaryCacheOnly(context)
        }
        EncryptedAuthPrefs.clearOpenCodeApiKey(context)
        AppPreferences.setOpenCodeEnabled(context, false)
    }

    @Test
    fun offlineClassContent_matchesClassAndBoardAccurately() {
        assertTrue(OfflineClassContentManager.matchesClassAndBoard("science8", "8", "CBSE"))
        assertFalse(OfflineClassContentManager.matchesClassAndBoard("science10", "8", "CBSE"))

        assertTrue(OfflineClassContentManager.matchesClassAndBoard("science10", "10", "BSEB"))
        assertFalse(OfflineClassContentManager.matchesClassAndBoard("physics", "10", "BSEB"))

        assertTrue(OfflineClassContentManager.matchesClassAndBoard("physicsbseb11", "11", "BSEB"))
        assertFalse(OfflineClassContentManager.matchesClassAndBoard("physicscb11", "11", "BSEB"))
        assertTrue(OfflineClassContentManager.matchesClassAndBoard("physicscb11", "11", "CBSE"))

        assertTrue(OfflineClassContentManager.matchesClassAndBoard("biology", "12", "BSEB"))
        assertFalse(OfflineClassContentManager.matchesClassAndBoard("biologycb12", "12", "BSEB"))
        assertTrue(OfflineClassContentManager.matchesClassAndBoard("biologycb12", "12", "CBSE"))
    }

    @Test
    fun offlineClassContent_rejectsUnsafePathsAndPrioritizesOfflineFilesInNotesRepository() {
        assertTrue(OfflineClassContentManager.isSafeRelPath("subjects_index.json"))
        assertTrue(OfflineClassContentManager.isSafeRelPath("biology/ch01.json"))
        assertTrue(OfflineClassContentManager.isSafeRelPath("practice_bank/physics.json"))

        assertFalse(OfflineClassContentManager.isSafeRelPath("../secret.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath("/etc/passwd.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath("biology\\ch01.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath(".hidden/ch01.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath("_internal/ch01.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath("biology/ch01.txt"))
        assertNull(OfflineClassContentManager.offlineFileFor(context, "../outside.json"))

        val offlineTarget = OfflineClassContentManager.offlineFileFor(context, "biology/ch01.json")
        assertNotNull(offlineTarget)
        offlineTarget!!.parentFile?.mkdirs()
        offlineTarget.writeText("""{"title":"Offline Priority Chapter","notes":[]}""", Charsets.UTF_8)

        val resolved = OfflineClassContentManager.resolveSavedContentFile(context, "notes_data/biology/ch01.json")
        assertEquals(offlineTarget.canonicalPath, resolved?.canonicalPath)

        val tempCacheFile = File(File(context.cacheDir, "content_cache"), "temp_only.json").apply {
            parentFile?.mkdirs()
            writeText("""{"ok":true}""", Charsets.UTF_8)
        }
        assertTrue(tempCacheFile.exists())

        runBlocking {
            val breakdown = OfflineClassContentManager.computeStorageBreakdown(context)
            assertTrue(breakdown.offlineClassFilesCount >= 1)
            assertTrue(breakdown.offlineClassBytes > 10L)
            assertTrue(breakdown.tempCacheBytes > 0L)

            val clearedCache = OfflineClassContentManager.clearTemporaryCacheOnly(context)
            assertTrue(clearedCache > 0L)
            assertTrue("Offline files must survive cache-only clear", offlineTarget.exists())

            val clearedOffline = OfflineClassContentManager.clearOfflineClassContent(context)
            assertTrue(clearedOffline > 0L)
            assertFalse(offlineTarget.exists())
        }
    }

    @Test
    fun offlineDownloadPlan_scopesToSelectedClass() {
        AppPreferences.setClassLevel(context, "10")
        AppPreferences.setStudentBoard(context, "BSEB")
        val plan = OfflineClassContentManager.buildDownloadPlan(
            context = context,
            includeAllClassSubjects = true,
            includeEbooks = false
        )
        assertEquals("10", plan.scope.classLevel)
        assertEquals("BSEB", plan.scope.board)
        assertTrue(plan.jsonPaths.contains("subjects_index.json"))
        assertTrue(plan.jsonPaths.contains("topic_taxonomy.json"))
        assertTrue(plan.jsonPaths.any { it.contains("10") })
    }

    @Test
    fun openCodeClient_validatesHttpsMasksKeysAndParsesResponses() {
        assertTrue(OpenCodeAiClient.isValidHttpsBaseUrl("https://opencode.ai/zen/v1"))
        assertFalse(OpenCodeAiClient.isValidHttpsBaseUrl("http://opencode.ai/zen/v1"))
        assertFalse(OpenCodeAiClient.isValidHttpsBaseUrl("ftp://example.com"))
        assertFalse(OpenCodeAiClient.isValidHttpsBaseUrl("not-a-url"))

        assertEquals(
            "https://opencode.ai/zen/v1/chat/completions",
            OpenCodeAiClient.buildChatCompletionsEndpoint("https://opencode.ai/zen/v1/")
        )
        assertEquals(
            "https://openrouter.ai/api/v1/chat/completions",
            OpenCodeAiClient.buildChatCompletionsEndpoint("https://openrouter.ai/api/v1/chat/completions")
        )

        assertEquals("", OpenCodeAiClient.maskApiKey(""))
        assertEquals("••••", OpenCodeAiClient.maskApiKey("abc"))
        assertEquals("••••wxyz", OpenCodeAiClient.maskApiKey("sk-secret-wxyz"))

        val rejected = OpenCodeAiClient.saveConfig(
            context = context,
            enabled = true,
            providerId = "custom",
            baseUrl = "http://insecure.example.com/v1",
            model = "qwen3-coder",
            newApiKeyOrNull = "sk-test-1234"
        )
        assertTrue(rejected.isFailure)

        val saved = OpenCodeAiClient.saveConfig(
            context = context,
            enabled = true,
            providerId = OpenCodeProviderPreset.OPENCODE_ZEN.id,
            baseUrl = "https://opencode.ai/zen/v1",
            model = "qwen3-coder",
            newApiKeyOrNull = "sk-zen-9876",
            preferOnline = true
        ).getOrThrow()
        assertTrue(saved.isReady)
        assertTrue(saved.hasApiKey)
        assertEquals("••••9876", saved.apiKeyMask)
        assertEquals("qwen3-coder", saved.model)

        val cleared = OpenCodeAiClient.saveConfig(
            context = context,
            enabled = true,
            providerId = OpenCodeProviderPreset.OPENCODE_ZEN.id,
            baseUrl = "https://opencode.ai/zen/v1",
            model = "qwen3-coder",
            newApiKeyOrNull = null,
            clearKey = true
        ).getOrThrow()
        assertFalse(cleared.hasApiKey)
        assertFalse(cleared.isReady)

        val textReply = OpenCodeAiClient.extractAssistantContent(
            """{"choices":[{"message":{"content":"Ohm's law states V = IR."}}]}"""
        )
        assertEquals("Ohm's law states V = IR.", textReply)

        val arrayReply = OpenCodeAiClient.extractAssistantContent(
            """{"choices":[{"message":{"content":[{"type":"text","text":"Line 1"},{"type":"text","text":"Line 2"}]}}]}"""
        )
        assertEquals("Line 1\nLine 2", arrayReply)

        val err401 = OpenCodeAiClient.extractErrorMessage("""{"error":{"message":"Invalid key"}}""", 401)
        assertTrue(err401.contains("Auth failed (401)"))
    }

    @Test
    fun nativeThemePaletteResolver_ensuresReadableContrastInkAcrossThemes() {
        val descriptors = NativeThemePaletteResolver.allThemeDescriptors()
        assertEquals(AppThemeMode.entries.size, descriptors.size)
        assertEquals(AppThemeMode.entries.size, descriptors.map { it.mode }.toSet().size)

        val darkInkOnCyberYellow = NativeThemePaletteResolver.contrastInkFor(Color.parseColor("#FACC15"))
        assertEquals(Color.parseColor("#0F172A"), darkInkOnCyberYellow)

        val lightInkOnEmerald = NativeThemePaletteResolver.contrastInkFor(Color.parseColor("#059669"))
        assertEquals(Color.WHITE, lightInkOnEmerald)
    }

    @Test
    fun settingsActivity_rendersSimpleGroupedUiWithoutBackupCardAndOpensSheetsSafely() {
        val controller = Robolectric.buildActivity(SettingsActivity::class.java).setup()
        val activity = controller.get()

        // Simple Settings cards & categorized rows are mounted
        assertNotNull(activity.findViewById<View>(R.id.cardAppearance))
        assertNotNull(activity.findViewById<View>(R.id.cardStudyPrefs))
        assertNotNull(activity.findViewById<View>(R.id.cardOfflineAiModel))
        assertNotNull(activity.findViewById<View>(R.id.cardReadingPrefs))
        assertNotNull(activity.findViewById<View>(R.id.cardUpdates))

        val rowTheme = activity.findViewById<View>(R.id.rowThemePicker)
        val rowOfflineClass = activity.findViewById<View>(R.id.rowOfflineClass)
        val rowStorage = activity.findViewById<View>(R.id.rowStorageManager)
        val rowOpenCode = activity.findViewById<View>(R.id.rowOpenCodeAi)
        val rowOnlineClass = activity.findViewById<View>(R.id.rowOnlineAiClass)

        assertNotNull(rowTheme)
        assertNotNull(rowOfflineClass)
        assertNotNull(rowStorage)
        assertNotNull(rowOpenCode)
        assertNotNull(rowOnlineClass)

        // Removed Backup & Storage resource must not exist anywhere in resources or hierarchy
        val removedCardId = activity.resources.getIdentifier("cardBackupStorage", "id", activity.packageName)
        assertEquals(0, removedCardId)

        // Interactive clicks must open bottom sheets cleanly without throwing
        assertTrue(rowTheme.performClick())
        assertTrue(rowOfflineClass.performClick())
        assertTrue(rowStorage.performClick())
        assertTrue(rowOpenCode.performClick())

        controller.pause().stop().destroy()
    }

    @Test
    fun onlineAiClassActivity_launchesAndBindsCoreViewsSafely() {
        val controller = Robolectric.buildActivity(OnlineAiClassActivity::class.java).setup()
        val activity = controller.get()

        assertNotNull(activity.findViewById<View>(R.id.onlineAiClassRoot))
        assertNotNull(activity.findViewById<View>(R.id.tvOnlineClassTitle))
        assertNotNull(activity.findViewById<View>(R.id.tvOnlineClassEnginePill))
        assertNotNull(activity.findViewById<View>(R.id.etOnlineClassPrompt))
        assertNotNull(activity.findViewById<View>(R.id.btnOnlineClassSend))

        controller.pause().stop().destroy()
    }
}
