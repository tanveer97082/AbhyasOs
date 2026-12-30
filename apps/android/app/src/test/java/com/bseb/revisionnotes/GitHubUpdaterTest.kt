package com.bseb.revisionnotes

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Pure-JVM unit tests for GitHubUpdater URL allowlist, version comparison,
 * and file-size formatting (no Robolectric or Android runtime required).
 */
class GitHubUpdaterTest {

    @Test
    fun isAllowedGitHubUrlAcceptsOnlyHttpsGitHubHosts() {
        assertTrue(GitHubUpdater.isAllowedGitHubUrl("https://api.github.com/repos/tanveer97082/AbhyasOs/releases/latest"))
        assertTrue(GitHubUpdater.isAllowedGitHubUrl("https://github.com/tanveer97082/AbhyasOs/releases/download/v1/app.apk"))
        assertTrue(GitHubUpdater.isAllowedGitHubUrl("https://objects.githubusercontent.com/some/path"))
        assertTrue(GitHubUpdater.isAllowedGitHubUrl("https://cdn.release-assets.githubusercontent.com/file.apk"))

        assertFalse(GitHubUpdater.isAllowedGitHubUrl("http://github.com/tanveer97082/AbhyasOs/releases/latest"))
        assertFalse(GitHubUpdater.isAllowedGitHubUrl("https://evil-github.com/app.apk"))
        assertFalse(GitHubUpdater.isAllowedGitHubUrl("https://github.com.attacker.example/app.apk"))
        assertFalse(GitHubUpdater.isAllowedGitHubUrl("https://example.com/app.apk"))
        assertFalse(GitHubUpdater.isAllowedGitHubUrl("not a url"))
    }

    @Test
    fun isRemoteVersionNewerComparesSemverAndBuildSuffixes() {
        assertTrue(GitHubUpdater.isRemoteVersionNewer("v1.2.0", "1.1.9", 10))
        assertTrue(GitHubUpdater.isRemoteVersionNewer("v2026.12.25.032820-305", "2026.12.25.023234-303", 303))
        assertFalse(GitHubUpdater.isRemoteVersionNewer("v1.1.9", "1.2.0", 10))
        assertFalse(GitHubUpdater.isRemoteVersionNewer("v1.2.0", "1.2.0", 10))
        assertFalse(GitHubUpdater.isRemoteVersionNewer("", "1.2.0", 10))

        assertTrue(GitHubUpdater.isRemoteVersionNewer("v1.2.0-build.12", "1.2.0", 10))
        assertFalse(GitHubUpdater.isRemoteVersionNewer("v1.2.0-build.9", "1.2.0", 10))
        assertTrue(GitHubUpdater.isRemoteVersionNewer("latest-apk-2026", "1.2.0", 10))
    }

    @Test
    fun formatBytesFormatsUnknownKbAndMb() {
        assertEquals("Unknown size", GitHubUpdater.formatBytes(0L))
        assertEquals("Unknown size", GitHubUpdater.formatBytes(-5L))
        assertEquals("512 KB", GitHubUpdater.formatBytes(512L * 1024L))
        assertEquals("35.34 MB", GitHubUpdater.formatBytes((35.34 * 1024 * 1024).toLong()))
    }
}
