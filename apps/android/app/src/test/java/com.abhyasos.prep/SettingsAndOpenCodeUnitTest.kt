package com.abhyasos.prep

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Pure-JVM unit and resource/architecture contract tests (no Robolectric required)
 * covering per-class offline matching & path safety, OpenCode URL/key/response helpers,
 * Backup & Storage removal, and Simple Settings / Online AI Class manifest & layout contracts.
 */
class SettingsAndOpenCodeUnitTest {

    private fun resolveAppDir(): File {
        val candidates = listOf(
            File("app"),
            File("apps/android/app"),
            File(".")
        )
        return candidates.first { File(it, "src/main/AndroidManifest.xml").exists() }
    }

    private fun readAppFile(relPath: String): String {
        val file = File(resolveAppDir(), relPath)
        assertTrue("Expected file to exist: ${file.path}", file.exists())
        return file.readText(Charsets.UTF_8)
    }

    @Test
    fun offlineClassContent_matchesClassAndBoardAcrossGrades6To12() {
        assertTrue(OfflineClassContentManager.matchesClassAndBoard("science6", "6", "CBSE"))
        assertTrue(OfflineClassContentManager.matchesClassAndBoard("science8", "8", "BSEB"))
        assertFalse(OfflineClassContentManager.matchesClassAndBoard("science10", "8", "CBSE"))

        assertTrue(OfflineClassContentManager.matchesClassAndBoard("science10", "10", "BSEB"))
        assertFalse(OfflineClassContentManager.matchesClassAndBoard("physics", "10", "BSEB"))

        assertTrue(OfflineClassContentManager.matchesClassAndBoard("physicsbseb11", "11", "BSEB"))
        assertFalse(OfflineClassContentManager.matchesClassAndBoard("physicscb11", "11", "BSEB"))
        assertTrue(OfflineClassContentManager.matchesClassAndBoard("physicscb11", "11", "CBSE"))
        assertTrue(OfflineClassContentManager.matchesClassAndBoard("history11", "11", "BSEB"))

        assertTrue(OfflineClassContentManager.matchesClassAndBoard("biology", "12", "BSEB"))
        assertFalse(OfflineClassContentManager.matchesClassAndBoard("biologycb12", "12", "BSEB"))
        assertTrue(OfflineClassContentManager.matchesClassAndBoard("biologycb12", "12", "CBSE"))
    }

    @Test
    fun offlineClassContent_validatesAndNormalizesPathsStrictlyAgainstTraversal() {
        assertEquals("biology/ch01.json", OfflineClassContentManager.normalizeRelPath("/notes_data/biology\\ch01.json "))
        assertTrue(OfflineClassContentManager.isSafeRelPath("subjects_index.json"))
        assertTrue(OfflineClassContentManager.isSafeRelPath("biology/ch01.json"))
        assertTrue(OfflineClassContentManager.isSafeRelPath("practice_bank/physics.json"))

        assertFalse(OfflineClassContentManager.isSafeRelPath(""))
        assertFalse(OfflineClassContentManager.isSafeRelPath("../secret.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath("/etc/passwd.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath("biology\\ch01.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath("biology//ch01.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath(".hidden/ch01.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath("_internal/ch01.json"))
        assertFalse(OfflineClassContentManager.isSafeRelPath("biology/ch01.txt"))

        assertEquals("0 B", OfflineClassContentManager.formatBytes(0L))
        assertEquals("1.0 KB", OfflineClassContentManager.formatBytes(1024L))
        assertEquals("2.0 MB", OfflineClassContentManager.formatBytes(2L * 1024L * 1024L))
    }

    @Test
    fun openCodeClient_validatesHttpsUrlsEndpointsMasksAndThinkingCleanup() {
        assertTrue(OpenCodeAiClient.isValidHttpsBaseUrl("https://opencode.ai/zen/v1"))
        assertTrue(OpenCodeAiClient.isValidHttpsBaseUrl("https://openrouter.ai/api/v1"))
        assertFalse(OpenCodeAiClient.isValidHttpsBaseUrl("http://opencode.ai/zen/v1"))
        assertFalse(OpenCodeAiClient.isValidHttpsBaseUrl("ftp://example.com/v1"))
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

        assertEquals(OpenCodeProviderPreset.OPENCODE_ZEN, OpenCodeProviderPreset.fromId("unknown"))
        assertEquals(OpenCodeProviderPreset.OPENROUTER, OpenCodeProviderPreset.fromId("openrouter"))
        assertEquals("https://api.openai.com/v1", OpenCodeProviderPreset.OPENAI.defaultBaseUrl)
        assertTrue(OpenCodeProviderPreset.entries.all { it == OpenCodeProviderPreset.CUSTOM || it.defaultBaseUrl.startsWith("https://") })

        val cleaned = OpenCodeAiClient.cleanAiReply("<think>hidden reasoning</think>\nV = I * R is Ohm's Law.")
        assertFalse(cleaned.contains("hidden reasoning"))
        assertTrue(cleaned.contains("Ohm's Law"))
    }

    @Test
    fun simpleSettings_removesBackupCardIncludesOfflineStorageAndRegistersOnlineAiClass() {
        val appDir = resolveAppDir()
        val deletedBackupInclude = File(appDir, "src/main/res/layout/include_settings_backup.xml")
        assertFalse("include_settings_backup.xml must remain deleted", deletedBackupInclude.exists())

        val activitySettingsXml = readAppFile("src/main/res/layout/activity_settings.xml")
        assertFalse(activitySettingsXml.contains("include_settings_backup"))
        assertFalse(activitySettingsXml.contains("cardBackupStorage"))
        assertTrue(activitySettingsXml.contains("include_settings_appearance"))
        assertTrue(activitySettingsXml.contains("include_settings_study"))
        assertTrue(activitySettingsXml.contains("include_settings_ai_tutor"))
        assertTrue(activitySettingsXml.contains("include_settings_reading"))
        assertTrue(activitySettingsXml.contains("include_settings_updates"))

        val studyXml = readAppFile("src/main/res/layout/include_settings_study.xml")
        assertTrue(studyXml.contains("@+id/rowOfflineClass"))
        assertTrue(studyXml.contains("@+id/rowStorageManager"))

        val aiXml = readAppFile("src/main/res/layout/include_settings_ai_tutor.xml")
        assertTrue(aiXml.contains("@+id/rowOpenCodeAi"))
        assertTrue(aiXml.contains("@+id/rowOnlineAiClass"))

        val manifestXml = readAppFile("src/main/AndroidManifest.xml")
        assertTrue(manifestXml.contains(".OnlineAiClassActivity"))
        assertTrue(manifestXml.contains("android.permission.REQUEST_INSTALL_PACKAGES"))

        val settingsKt = readAppFile("src/main/java/com.abhyasos.prep/SettingsActivity.kt")
        assertFalse(settingsKt.contains("cardBackupStorage"))
        assertTrue(settingsKt.contains("setupAppearanceSection()"))
        assertTrue(settingsKt.contains("setupStudyAndOfflineSection()"))
        assertTrue(settingsKt.contains("setupAiAndOpenCodeSection()"))

        val floatingKt = readAppFile("src/main/java/com.abhyasos.prep/FloatingAiTutorService.kt")
        assertTrue(floatingKt.contains("NativeThemePaletteResolver.resolve(this)"))
    }
}
