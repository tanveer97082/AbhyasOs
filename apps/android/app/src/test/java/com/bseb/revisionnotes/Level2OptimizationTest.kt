package com.bseb.revisionnotes

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

/**
 * Pure-JVM unit tests for Part 2 Level 2 optimizations:
 * - ClassBundleManager storage headroom check, metered-network guard, and HTTP Range resume decisions.
 * - GitHubUpdater ABI split APK asset scoring.
 */
class Level2OptimizationTest {

    @Test
    fun diskSpaceCheckEnforcesSafetyHeadroom() {
        val tenMb = 10L * 1024L * 1024L
        val thirtyMb = 30L * 1024L * 1024L
        val eightyMb = 80L * 1024L * 1024L

        // For 10 MB: max(20 MB, 10 + 20 MB) = 30 MB
        assertEquals(thirtyMb, ClassBundleManager.requiredSpaceWithHeadroom(tenMb))
        assertFalse(ClassBundleManager.hasEnoughDiskSpace(thirtyMb - 1L, tenMb))
        assertTrue(ClassBundleManager.hasEnoughDiskSpace(thirtyMb, tenMb))

        // For 80 MB: max(160 MB, 80 + 20 MB) = 160 MB
        assertEquals(eightyMb * 2L, ClassBundleManager.requiredSpaceWithHeadroom(eightyMb))
        assertFalse(ClassBundleManager.hasEnoughDiskSpace(eightyMb + tenMb, eightyMb))
        assertTrue(ClassBundleManager.hasEnoughDiskSpace(eightyMb * 2L, eightyMb))
    }

    @Test
    fun meteredDownloadWarningTriggersOnlyForLargeUnconfirmedDownloads() {
        val threshold = ClassBundleManager.METERED_WARN_THRESHOLD_BYTES
        assertFalse(ClassBundleManager.shouldWarnMeteredDownload(isMetered = false, totalBytes = threshold * 2, allowMetered = false))
        assertFalse(ClassBundleManager.shouldWarnMeteredDownload(isMetered = true, totalBytes = threshold - 1L, allowMetered = false))
        assertTrue(ClassBundleManager.shouldWarnMeteredDownload(isMetered = true, totalBytes = threshold, allowMetered = false))
        assertFalse(ClassBundleManager.shouldWarnMeteredDownload(isMetered = true, totalBytes = threshold * 2, allowMetered = true))
    }

    @Test
    fun rangeResumeParsesContentRangeAndDecidesCleanly() {
        assertEquals(1024L, ClassBundleManager.parseContentRangeStart("bytes 1024-4095/8192"))
        assertEquals(0L, ClassBundleManager.parseContentRangeStart("BYTES 0-99/*"))
        assertNull(ClassBundleManager.parseContentRangeStart(null))
        assertNull(ClassBundleManager.parseContentRangeStart("bytes */8192"))

        assertEquals(
            ClassBundleManager.RangeResumeAction.RESUME,
            ClassBundleManager.decideRangeAction(existingBytes = 1024L, httpCode = 206, contentRangeHeader = "bytes 1024-4095/8192"),
        )
        assertEquals(
            ClassBundleManager.RangeResumeAction.RESTART_FROM_ZERO,
            ClassBundleManager.decideRangeAction(existingBytes = 1024L, httpCode = 206, contentRangeHeader = "bytes 512-4095/8192"),
        )
        assertEquals(
            ClassBundleManager.RangeResumeAction.RESTART_FROM_ZERO,
            ClassBundleManager.decideRangeAction(existingBytes = 1024L, httpCode = 200, contentRangeHeader = null),
        )
        assertEquals(
            ClassBundleManager.RangeResumeAction.RETRY_WITHOUT_RANGE,
            ClassBundleManager.decideRangeAction(existingBytes = 4096L, httpCode = 416, contentRangeHeader = "bytes */4096"),
        )
        assertEquals(
            ClassBundleManager.RangeResumeAction.FAIL,
            ClassBundleManager.decideRangeAction(existingBytes = 1024L, httpCode = 503, contentRangeHeader = null),
        )
    }

    @Test
    fun computeFileSha256MatchesKnownVector() {
        val dir = Files.createTempDirectory("bundle-hash-test").toFile()
        try {
            val file = File(dir, "sample.json")
            file.writeText("abc", Charsets.UTF_8)
            assertEquals(
                "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
                ClassBundleManager.computeFileSha256(file),
            )
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun githubUpdaterPrefersMatchingAbiSplitApkOverUniversal() {
        val arm64 = "AbhyasOs-v4.2.0-arm64-v8a-release.apk"
        val arm32 = "AbhyasOs-v4.2.0-armeabi-v7a-release.apk"
        val universal = "AbhyasOs-v4.2.0-universal-release.apk"
        val debugApk = "AbhyasOs-v4.2.0-arm64-v8a-debug.apk"
        val x86Apk = "AbhyasOs-v4.2.0-x86_64-release.apk"

        assertTrue(
            GitHubUpdater.scoreApkAssetForDevice(arm64, prefers64Bit = true, supportsArm32 = true) >
                GitHubUpdater.scoreApkAssetForDevice(universal, prefers64Bit = true, supportsArm32 = true),
        )
        assertTrue(
            GitHubUpdater.scoreApkAssetForDevice(universal, prefers64Bit = true, supportsArm32 = true) >
                GitHubUpdater.scoreApkAssetForDevice(arm32, prefers64Bit = true, supportsArm32 = true),
        )
        assertTrue(
            GitHubUpdater.scoreApkAssetForDevice(arm32, prefers64Bit = false, supportsArm32 = true) >
                GitHubUpdater.scoreApkAssetForDevice(universal, prefers64Bit = false, supportsArm32 = true),
        )
        assertEquals(-1, GitHubUpdater.scoreApkAssetForDevice(debugApk, prefers64Bit = true, supportsArm32 = true))
        assertEquals(-1, GitHubUpdater.scoreApkAssetForDevice(x86Apk, prefers64Bit = true, supportsArm32 = true))
    }
}
