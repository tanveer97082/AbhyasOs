package com.abhyasos.prep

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

    @Test
    fun githubUpdaterMatchesAlreadyInstalledApkVariant() {
        val arm64 = "AbhyasOS-v2027.01.01-android-arm64-v8a-release.apk"
        val arm32 = "AbhyasOS-v2027.01.01-android-armeabi-v7a-release.apk"
        val universal = "AbhyasOS-v2027.01.01-android-universal-release.apk"

        assertEquals(
            InstalledApkVariant.UNIVERSAL,
            GitHubUpdater.detectInstalledApkVariantFromEntries(
                sequenceOf("classes.dex", "lib/arm64-v8a/libfoo.so", "lib/armeabi-v7a/libfoo.so")
            )
        )
        assertEquals(
            InstalledApkVariant.ARM64_V8A,
            GitHubUpdater.detectInstalledApkVariantFromEntries(sequenceOf("lib/arm64-v8a/libfoo.so"))
        )
        assertEquals(
            InstalledApkVariant.ARMEABI_V7A,
            GitHubUpdater.detectInstalledApkVariantFromEntries(sequenceOf("lib/armeabi-v7a/libfoo.so"))
        )
        assertEquals(
            InstalledApkVariant.UNKNOWN,
            GitHubUpdater.detectInstalledApkVariantFromEntries(sequenceOf("classes.dex"))
        )

        // Installed universal APK must prefer universal download even on a 64-bit device
        assertTrue(
            GitHubUpdater.scoreApkAssetForDevice(universal, prefers64Bit = true, supportsArm32 = true, InstalledApkVariant.UNIVERSAL) >
                GitHubUpdater.scoreApkAssetForDevice(arm64, prefers64Bit = true, supportsArm32 = true, InstalledApkVariant.UNIVERSAL)
        )
        // Installed arm64 split prefers arm64 over universal
        assertTrue(
            GitHubUpdater.scoreApkAssetForDevice(arm64, prefers64Bit = true, supportsArm32 = true, InstalledApkVariant.ARM64_V8A) >
                GitHubUpdater.scoreApkAssetForDevice(universal, prefers64Bit = true, supportsArm32 = true, InstalledApkVariant.ARM64_V8A)
        )
        // Installed armeabi-v7a split prefers armeabi-v7a over universal
        assertTrue(
            GitHubUpdater.scoreApkAssetForDevice(arm32, prefers64Bit = false, supportsArm32 = true, InstalledApkVariant.ARMEABI_V7A) >
                GitHubUpdater.scoreApkAssetForDevice(universal, prefers64Bit = false, supportsArm32 = true, InstalledApkVariant.ARMEABI_V7A)
        )
    }
}
