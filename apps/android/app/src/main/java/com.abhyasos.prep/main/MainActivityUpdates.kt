package com.abhyasos.prep

import android.util.Log
import android.view.View
import android.webkit.WebView
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.util.Locale


internal fun MainActivity.reloadAllPortalsAfterOtaUpdate(updatedBundleVersion: String, toastMessage: String?) {
    val hostActivity = this
    appliedOtaBundleVersion = updatedBundleVersion
    lifecycleScope.launch(Dispatchers.IO) {
        try {
            repository.clearCache()
            officialEbooksCatalogJson = null
            cachedTopicTaxonomyJson = null
            cachedNoticesJson = null
            val refreshedSummaries = repository.getSubjectSummaries()
            withContext(Dispatchers.Main) {
                if (isFinishing || isDestroyed) return@withContext
                subjectSummaries = refreshedSummaries
                renderNotesSubjectsLanding()
                if (notesLevel == NotesLevel.UNITS) renderNotesUnitsBrowser()
                if (notesMode == NotesMode.EBOOKS) {
                    if (activeEbookSubjectId != null) renderEbooksChaptersSubpage()
                    else renderEbooksSubjectsLanding()
                }
                refreshOfficialNoticesBadgeAsync()
                if (activeSubjectSummary != null && notesLevel == NotesLevel.READER) {
                    loadSelectedSubjectChapters()
                }
                // Fresh OTA files on disk must not be masked by WebView cache.
                runCatching {
                    dashboardWebView?.clearCache(true)
                    revisionWebView?.clearCache(true)
                    testsWebView?.clearCache(true)
                }
                val reloadDashboard = dashboardPortalLoaded || activeTabId == R.id.nav_dashboard
                dashboardPortalLoaded = false
                dashboardWebViewReady = false
                if (reloadDashboard) {
                    loadDashboardPortal()
                }
                if (revisionPortalLoaded || activeTabId == R.id.nav_revision) {
                    revisionPortalLoaded = false
                    revisionWebViewReady = false
                    loadRevisionPortal()
                }
                if (testsPortalLoaded || activeTabId == R.id.nav_tests) {
                    testsPortalLoaded = false
                    testsWebViewReady = false
                    loadTestsPortal()
                }
                if (!toastMessage.isNullOrBlank()) {
                    Toast.makeText(hostActivity, toastMessage, Toast.LENGTH_SHORT).show()
                }
            }
        } catch (ex: Exception) {
            Log.w("MainActivity", "Could not reload portals after OTA update", ex)
        }
    }
}


internal fun MainActivity.refreshUpdateReadyBanner() {
    val ready = GitHubUpdater.getDownloadedReadyApk(this)
    if (ready != null) {
        val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
        binding.updateReadyBanner.tvUpdateReadyLabel.text = if (isEn) {
            "📦 Install Update Ready (${ready.second})"
        } else {
            "📦 नया अपडेट इंस्टॉल के लिए तैयार (${ready.second})"
        }
        binding.updateReadyBanner.root.visibility = View.VISIBLE
    } else {
        binding.updateReadyBanner.root.visibility = View.GONE
    }
}


internal fun MainActivity.launchReadyApkInstall(apkFile: File) {
    pendingInstallApkFile = apkFile
    when (val installRes = GitHubUpdater.installApk(this, apkFile)) {
        ApkInstallResult.InstallerLaunched -> {
            pendingInstallApkFile = null
        }
        is ApkInstallResult.NeedsUnknownSourcesPermission -> {
            val opened = GitHubUpdater.launchUnknownSourcesSettings(
                this,
                unknownSourcesLauncher,
                installRes.settingsIntent
            )
            Toast.makeText(
                this,
                if (opened) {
                    "Allow 'Install unknown apps' for AbhyasOS to finish updating."
                } else {
                    "Open Android Settings → Apps → AbhyasOS → Install unknown apps to install the update."
                },
                Toast.LENGTH_LONG
            ).show()
        }
        is ApkInstallResult.Error -> {
            showActionError(installRes.message)
        }
    }
}


internal fun MainActivity.runUnifiedStartupUpdateCheck() {
    val hostActivity = this
    lifecycleScope.launch {
        // B5b: GitHub OTA gone — content is fetched live from the PHP server.
        var otaSummary = "✓ Content fetched live from the PHP server"

        if (!GitHubUpdater.shouldRunStartupCheck(hostActivity)) return@launch
        try {
            AppPreferences.setLastApkAutoCheckMs(hostActivity, System.currentTimeMillis())
            val apkResult = GitHubUpdater.checkLatestRelease(hostActivity)
            if (isFinishing || isDestroyed) return@launch
            if (apkResult is UpdateCheckResult.UpdateAvailable) {
                val readyExisting = GitHubUpdater.getDownloadedReadyApk(hostActivity)
                if (readyExisting != null && readyExisting.second.equals(apkResult.release.tagName, ignoreCase = true)) {
                    refreshUpdateReadyBanner()
                    return@launch
                }
                val dismissedTag = AppPreferences.getDismissedApkTag(hostActivity)
                if (dismissedTag.equals(apkResult.release.tagName, ignoreCase = true)) return@launch
                showUnifiedUpdatePopup(apkResult.release, otaSummary)
            }
        } catch (ex: Exception) {
            Log.d("MainActivity", "Startup APK update check skipped: ${ex.message}")
        }
    }
}


internal fun MainActivity.showUnifiedUpdatePopup(release: GitHubReleaseInfo, otaSummary: String) {
    val hostActivity = this
    if (isFinishing || isDestroyed) return
    val sizeMb = if (release.apkSizeBytes > 0L) {
        String.format(java.util.Locale.US, "%.1f MB", release.apkSizeBytes / (1024.0 * 1024.0))
    } else {
        "APK"
    }
    val notesPreview = release.releaseNotes.take(320)
    val message = buildString {
        append("1. Study Content:\n")
        append(otaSummary)
        append("\n\n2. App APK Update (${release.tagName} · $sizeMb):\n")
        append(notesPreview)
        append("\n\nDownload runs in the background so you can keep studying. Once ready, an “Install Update Ready” banner will appear across all screens.")
    }
    MaterialAlertDialogBuilder(this)
        .setTitle("AbhyasOS — Update Available")
        .setMessage(message)
        .setNeutralButton("Hide") { dialog, _ ->
            AppPreferences.setDismissedApkTag(this, release.tagName)
            dialog.dismiss()
        }
        .setNegativeButton("Content Updates") { _, _ ->
            Toast.makeText(hostActivity, "Notes load directly from the server — connect to the internet.", Toast.LENGTH_LONG).show()
        }
        .setPositiveButton("Download APK") { _, _ ->
            startBackgroundApkDownload(release)
        }
        .show()
}


internal fun MainActivity.startBackgroundApkDownload(release: GitHubReleaseInfo) {
    val hostActivity = this
    if (isFinishing || isDestroyed) return
    Toast.makeText(
        this,
        "Downloading ${release.tagName} in background… Keep studying!",
        Toast.LENGTH_SHORT
    ).show()

    lifecycleScope.launch {
        val result = GitHubUpdater.downloadApk(hostActivity, release) { _, _, _ ->
            // Silent background download so study screen is never blocked
        }
        if (isFinishing || isDestroyed) return@launch
        result.onSuccess { apkFile ->
            AppPreferences.setReadyApkInfo(hostActivity, apkFile.absolutePath, release.tagName)
            refreshUpdateReadyBanner()
            Toast.makeText(
                hostActivity,
                "📦 Update ${release.tagName} downloaded! Tap the top banner to install anytime.",
                Toast.LENGTH_LONG
            ).show()
        }.onFailure { err ->
            showActionError(err.localizedMessage ?: "APK download failed. Please try again.")
        }
    }
}

