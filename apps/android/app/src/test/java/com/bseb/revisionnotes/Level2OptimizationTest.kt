package com.bseb.revisionnotes

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Pure-JVM unit tests for Part 2 Level 2 optimizations:
 * - GitHubUpdater ABI split APK asset scoring.
 */
class Level2OptimizationTest {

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
