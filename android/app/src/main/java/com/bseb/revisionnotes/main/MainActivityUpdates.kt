package com.bseb.revisionnotes

import android.Manifest
import android.annotation.SuppressLint
import android.app.Dialog
import android.app.DownloadManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.pdf.PdfRenderer
import android.app.ActivityManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.graphics.BitmapFactory
import java.io.ByteArrayOutputStream
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.Base64
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import android.view.animation.OvershootInterpolator
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.CheckBox
import android.widget.CompoundButton
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import com.bseb.revisionnotes.databinding.DialogPrintStudioBinding
import com.bseb.revisionnotes.databinding.DialogSearchablePickerBinding
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.card.MaterialCardView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.switchmaterial.SwitchMaterial
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import kotlin.math.roundToInt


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
                    binding.dashboardWebView.clearCache(true)
                    binding.revisionWebView.clearCache(true)
                    binding.testsWebView.clearCache(true)
                }
                dashboardPortalLoaded = false
                dashboardWebViewReady = false
                loadDashboardPortal()
                if (revisionPortalLoaded) {
                    revisionPortalLoaded = false
                    revisionWebViewReady = false
                    loadRevisionPortal()
                }
                if (testsPortalLoaded) {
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
        val isEn = printState.studyMedium == StudyMedium.ENGLISH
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
            Toast.makeText(
                this,
                "Allow 'Install unknown apps' for BSEB Saarthi to finish updating.",
                Toast.LENGTH_LONG
            ).show()
            unknownSourcesLauncher.launch(installRes.settingsIntent)
        }
        is ApkInstallResult.Error -> {
            showActionError(installRes.message)
        }
    }
}


internal fun MainActivity.runUnifiedStartupUpdateCheck() {
    val hostActivity = this
    lifecycleScope.launch {
        var otaSummary = "Notes & UI bundle checked"
        try {
            val otaResult = withContext(Dispatchers.IO) {
                OtaBundleManager.checkAndSyncOtaBundle(hostActivity)
            }
            if (otaResult.status == OtaSyncResult.Status.UPDATED) {
                otaSummary = "✓ Silent OTA updated (${otaResult.updatedFileCount} files synced to ${otaResult.bundleVersion})"
                if (!isFinishing && !isDestroyed) {
                    reloadAllPortalsAfterOtaUpdate(
                        updatedBundleVersion = otaResult.bundleVersion,
                        toastMessage = "Silent OTA applied (${otaResult.updatedFileCount} files synced)."
                    )
                }
            } else if (otaResult.status == OtaSyncResult.Status.UP_TO_DATE) {
                otaSummary = "✓ Notes & UI bundle is up to date (${otaResult.bundleVersion})"
            }
        } catch (ex: Exception) {
            Log.d("MainActivity", "Silent OTA sync skipped: ${ex.message}")
        }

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
        append("1. Silent OTA (Notes & UI):\n")
        append(otaSummary)
        append("\n\n2. App APK Update (${release.tagName} · $sizeMb):\n")
        append(notesPreview)
        append("\n\nDownload runs in the background so you can keep studying. Once ready, an “Install Update Ready” banner will appear across all screens.")
    }
    MaterialAlertDialogBuilder(this)
        .setTitle("BSEB Saarthi — Update Available")
        .setMessage(message)
        .setNeutralButton("Hide") { dialog, _ ->
            AppPreferences.setDismissedApkTag(this, release.tagName)
            dialog.dismiss()
        }
        .setNegativeButton("Sync OTA") { _, _ ->
            lifecycleScope.launch(Dispatchers.IO) {
                val res = OtaBundleManager.checkAndSyncOtaBundle(hostActivity, forceRefresh = true)
                withContext(Dispatchers.Main) {
                    if (isFinishing || isDestroyed) return@withContext
                    if (res.status == OtaSyncResult.Status.UPDATED) {
                        reloadAllPortalsAfterOtaUpdate(res.bundleVersion, "OTA synced (${res.updatedFileCount} files).")
                    } else {
                        Toast.makeText(hostActivity, res.message, Toast.LENGTH_SHORT).show()
                    }
                }
            }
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

