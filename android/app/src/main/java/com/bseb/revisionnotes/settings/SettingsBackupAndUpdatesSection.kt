package com.bseb.revisionnotes

import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.text.InputType
import android.util.Log
import android.view.View
import android.widget.EditText
import android.widget.Toast
import androidx.annotation.RequiresApi
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.OutputStreamWriter
import java.util.Locale

internal fun SettingsActivity.setupBackupStorageCard() {
    val hostActivity = this
    binding.cardBackupStorage.btnExportBackup.setOnClickListener {
        runUiSafely("Export progress backup") {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                exportBackupToDownloads()
            } else {
                backupExportLauncher.launch("BSEB_Notes_Backup.json")
            }
        }
    }
    binding.cardBackupStorage.btnRestoreBackup.setOnClickListener {
        runUiSafely("Restore progress backup") {
            backupRestoreLauncher.launch(arrayOf("application/json", "text/json", "text/plain"))
        }
    }
    binding.cardBackupStorage.btnClearPdfCache.setOnClickListener {
        runUiSafely("Clear temporary PDF cache") {
            lifecycleScope.launch {
                try {
                    val deletedBytes = withContext(Dispatchers.IO) { clearTemporaryPdfCache() }
                    updateStorageUsage()
                    Toast.makeText(
                        hostActivity,
                        "Temporary PDF cache cleared (${formatStorageSize(deletedBytes)}). Test scores were kept.",
                        Toast.LENGTH_LONG
                    ).show()
                } catch (ex: Exception) {
                    Log.e("SettingsActivity", "Could not clear temporary PDF cache", ex)
                    Toast.makeText(hostActivity, "PDF cache could not be cleared.", Toast.LENGTH_LONG).show()
                }
            }
        }
    }
    binding.cardBackupStorage.btnResetAnalytics.setOnClickListener {
        runUiSafely("Reset analytics") {
            MaterialAlertDialogBuilder(this)
                .setTitle("Reset Analytics & Cache?")
                .setMessage("This will clear your test history, streak, chapter mastery stats, and temporary cache. Your offline notes & model papers stay intact.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Reset") { _, _ ->
                    lifecycleScope.launch {
                        try {
                            AppPreferences.resetTestAnalytics(hostActivity)
                            withContext(Dispatchers.IO) { clearOfflineCaches() }
                            updateStorageUsage()
                            if (!isFinishing && !isDestroyed) {
                                Toast.makeText(hostActivity, "Test analytics & cache cleared.", Toast.LENGTH_SHORT).show()
                            }
                        } catch (ex: kotlinx.coroutines.CancellationException) {
                            throw ex
                        } catch (ex: Exception) {
                            Log.e("SettingsActivity", "Could not reset analytics and cache", ex)
                            runUiSafely("Reset analytics") {
                                Toast.makeText(hostActivity, "Reset could not be completed.", Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                }
                .show()
        }
    }
    updateStorageUsage()
}

@RequiresApi(Build.VERSION_CODES.Q)

internal fun SettingsActivity.exportBackupToDownloads() {
    val hostActivity = this
    lifecycleScope.launch {
        try {
            withContext(Dispatchers.IO) {
                val json = AppPreferences.createBackupJson(hostActivity)
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, "BSEB_Notes_Backup.json")
                    put(MediaStore.Downloads.MIME_TYPE, "application/json")
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("Could not create the backup in Downloads.")
                try {
                    contentResolver.openOutputStream(uri)?.use { output ->
                        OutputStreamWriter(output, Charsets.UTF_8).use { it.write(json) }
                    } ?: throw IllegalStateException("Could not write the backup file.")
                    val published = contentResolver.update(
                        uri,
                        ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) },
                        null,
                        null
                    )
                    if (published != 1) throw IllegalStateException("Could not publish the backup file.")
                } catch (ex: Exception) {
                    contentResolver.delete(uri, null, null)
                    throw ex
                }
            }
            Toast.makeText(hostActivity, "Backup saved to Downloads/BSEB_Notes_Backup.json.", Toast.LENGTH_LONG).show()
        } catch (ex: Exception) {
            Log.e("SettingsActivity", "Could not export backup to Downloads", ex)
            Toast.makeText(hostActivity, "Backup export failed.", Toast.LENGTH_LONG).show()
        }
    }
}


internal fun SettingsActivity.exportBackupToUri(uri: android.net.Uri) {
    val hostActivity = this
    lifecycleScope.launch {
        try {
            val json = withContext(Dispatchers.IO) { AppPreferences.createBackupJson(hostActivity) }
            withContext(Dispatchers.IO) {
                contentResolver.openOutputStream(uri)?.use { output ->
                    OutputStreamWriter(output, Charsets.UTF_8).use { it.write(json) }
                } ?: throw IllegalStateException("Could not open the selected backup destination.")
            }
            Toast.makeText(hostActivity, "Progress and bookmarks backup exported.", Toast.LENGTH_LONG).show()
        } catch (ex: Exception) {
            Log.e("SettingsActivity", "Could not export backup", ex)
            Toast.makeText(hostActivity, "Backup export failed.", Toast.LENGTH_LONG).show()
        }
    }
}


internal fun SettingsActivity.refreshPreferenceControls() {
    syncScaleToggleUi()
    syncFloatingAiSwitchUi()
    binding.cardReadingPrefs.switchKeepScreenAwake.isChecked = AppPreferences.isKeepScreenAwakeEnabled(this)
    binding.cardReadingPrefs.switchHapticFeedback.isChecked = AppPreferences.isHapticFeedbackEnabled(this)
}


internal fun SettingsActivity.clearTemporaryPdfCache(): Long {
    var totalFreed = 0L
    for (dirName in listOf("pdf", "shared_pdfs", "ocr_captures")) {
        val dir = File(cacheDir, dirName)
        if (!dir.exists()) continue
        val size = directorySize(dir)
        if (!dir.deleteRecursively()) throw IllegalStateException("Could not delete temporary cache ($dirName).")
        totalFreed += size
    }
    return totalFreed
}


@SuppressLint("SetTextI18n")
internal fun SettingsActivity.updateStorageUsage() {
    lifecycleScope.launch {
        val usage = withContext(Dispatchers.IO) {
            val cacheBytes = directorySize(cacheDir)
            val customPhotos = File(filesDir, "custom_photos")
            cacheBytes to directorySize(customPhotos)
        }
        if (!isFinishing && !isDestroyed) {
            binding.cardBackupStorage.tvStorageUsage.text =
                "App cache: ${formatStorageSize(usage.first)} · Custom photos: ${formatStorageSize(usage.second)}"
        }
    }
}


internal fun SettingsActivity.directorySize(file: File): Long {
    if (!file.exists() || !file.canRead()) return 0L
    if (file.isFile) return file.length()
    return file.listFiles()?.sumOf(::directorySize) ?: 0L
}


internal fun SettingsActivity.formatStorageSize(bytes: Long): String {
    if (bytes < 1024) return "$bytes B"
    val kb = bytes / 1024.0
    if (kb < 1024) return String.format(java.util.Locale.US, "%.1f KB", kb)
    return String.format(java.util.Locale.US, "%.1f MB", kb / 1024.0)
}


internal fun SettingsActivity.clearOfflineCaches() {
    cacheDir.listFiles()?.forEach { file ->
        if (!file.deleteRecursively()) {
            Log.w("SettingsActivity", "Could not delete temporary cache ${file.name}")
        }
    }
    try {
        val downloadsDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: return
        File(downloadsDir, "updates").listFiles()?.forEach { file ->
            if (!file.delete()) Log.w("SettingsActivity", "Could not delete cached update ${file.name}")
        }
    } catch (ex: Exception) {
        Log.w("SettingsActivity", "Could not clear downloaded update cache", ex)
    }
}


internal fun SettingsActivity.formatOtaLastSynced(): String {
    val ms = AppPreferences.getOtaLastSyncedMs(this)
    if (ms <= 0L) return "Last OTA Sync: Never (Bundled Offline Assets)"
    val fmt = java.text.SimpleDateFormat("dd MMM yyyy, hh:mm a", java.util.Locale.getDefault())
    return "Last OTA Sync: ${fmt.format(java.util.Date(ms))}"
}


@SuppressLint("SetTextI18n")
internal fun SettingsActivity.setupGitHubUpdaterCard() {
    val installedVersion = getInstalledAppVersion()
    binding.cardUpdates.tvInstalledVersion.text =
        "App APK: v${installedVersion.name.removePrefix("v").removePrefix("V")} (Build ${installedVersion.code})"
    binding.cardUpdates.tvOtaBundleVersion.text =
        "Notes & UI Bundle: ${OtaBundleManager.getInstalledBundleVersion(this)}"
    binding.cardUpdates.tvOtaLastSynced.text = formatOtaLastSynced()
    binding.cardUpdates.tvUpdateStatusBadge.text =
        if (AppPreferences.getOtaLastSyncedMs(this) > 0L) "OTA SYNCED" else "OFFLINE READY"

    // Hidden 7-tap debug/crash trigger intentionally removed; user crash reports route to Admin Vault.
    binding.cardBackupStorage.btnViewCrashLog.visibility = View.GONE
    binding.cardUpdates.layoutVersionSummary.isClickable = false
    binding.cardUpdates.layoutVersionSummary.setOnClickListener(null)

    binding.cardUpdates.btnCheckOtaUpdates.setOnClickListener {
        runUiSafely("Check OTA updates") { runManualOtaCheck() }
    }
    refreshOemStoreUpdateButton()

    binding.cardUpdates.btnGoogleAuth.setOnClickListener {
        runUiSafely("Google sign-in") { runGoogleAuthToggle() }
    }
    refreshGoogleAuthUi()

    binding.cardUpdates.btnShareAppApk.setOnClickListener {
        runUiSafely("Share App APK") { shareInstalledApk() }
    }

    binding.cardUpdates.btnCheckUpdates.setOnClickListener {
        runUiSafely("Check for updates") { runManualUpdateCheck() }
    }
    binding.cardUpdates.tvUpdateStatusBadge.setOnLongClickListener {
        runUiSafely("Owner Controls") { promptMasterOwnerPinAndOpenPanel() }
        true
    }

    binding.cardUpdates.btnDownloadInstallApk.setOnClickListener {
        runUiSafely("Download update") {
            val rel = latestRelease ?: return@runUiSafely
            downloadAndInstallRelease(rel)
        }
    }
}


@SuppressLint("SetTextI18n")
internal fun SettingsActivity.refreshGoogleAuthUi() {
    val user = GoogleSignInManager.currentUser(this)
    binding.cardUpdates.tvGoogleAuthStatus.visibility = View.VISIBLE
    if (user != null) {
        val role = GoogleSignInManager.getResolvedUserRole(this)
        val isAdmin = GoogleSignInManager.isAdmin(this)
        val rolePrefix = when {
            role == "owner" -> "👑 Owner"
            isAdmin -> "👑 Admin"
            role != "student" -> role.replaceFirstChar { it.uppercase() }
            else -> "Google"
        }
        binding.cardUpdates.btnGoogleAuth.text = "👤 Signed in • Tap to Sign Out"
        binding.cardUpdates.tvGoogleAuthStatus.text =
            "$rolePrefix: " + user.email.ifBlank { user.displayName.ifBlank { "Account linked" } }
    } else {
        binding.cardUpdates.btnGoogleAuth.text = "🔐 Sign in with Google"
        binding.cardUpdates.tvGoogleAuthStatus.text = if (GoogleSignInManager.isConfigured()) {
            "Personal Cloud Vault & cross-device sync"
        } else {
            "Google sign-in is not configured in this build"
        }
    }
}

private data class OemStoreUpdateTarget(
    val storeLabel: String,
    val storePackage: String,
    val updateUrl: String
)

private fun SettingsActivity.resolveDeviceOemStoreTarget(): OemStoreUpdateTarget? {
    val rawRouter = AppPreferences.getUpdateRouterJson(this)
    if (rawRouter.isBlank()) return null
    val cfg = runCatching { JSONObject(rawRouter) }.getOrNull() ?: return null
    if (!cfg.optBoolean("globalOemRouterEnabled", false)) return null
    val stores = cfg.optJSONObject("stores") ?: return null

    val installerPkg = runCatching {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            packageManager.getInstallSourceInfo(packageName).installingPackageName
        } else {
            @Suppress("DEPRECATION")
            packageManager.getInstallerPackageName(packageName)
        }
    }.getOrNull().orEmpty().trim().lowercase(Locale.US)

    val haystack = "${Build.MANUFACTURER.orEmpty()} ${Build.BRAND.orEmpty()} ${Build.MODEL.orEmpty()}"
        .lowercase(Locale.US)
    val oemKey = when {
        installerPkg == "com.bbk.appstore" -> "vivo"
        installerPkg == "com.xiaomi.mipicks" -> "xiaomi"
        installerPkg == "com.sec.android.app.samsungapps" -> "samsung"
        installerPkg == "com.heytap.market" || installerPkg == "com.oppo.market" -> "oppo_realme_oneplus"
        installerPkg == "com.indus.appstore" -> "indus"
        haystack.contains("iqoo") || haystack.contains("vivo") -> "vivo"
        haystack.contains("xiaomi") || haystack.contains("redmi") || haystack.contains("poco") -> "xiaomi"
        haystack.contains("samsung") -> "samsung"
        haystack.contains("oppo") || haystack.contains("realme") ||
            haystack.contains("oneplus") || haystack.contains("one plus") -> "oppo_realme_oneplus"
        else -> "indus"
    }

    val matchedKey = if (stores.optJSONObject(oemKey) != null) oemKey else "indus"
    val storeObj = stores.optJSONObject(matchedKey) ?: return null
    if (!storeObj.optBoolean("published", false)) return null

    val url = storeObj.optString("url").trim().ifBlank { storeObj.optString("deepLink").trim() }
    val lowerUrl = url.lowercase(Locale.US)
    if (url.isBlank() || (!lowerUrl.startsWith("https://") && !lowerUrl.startsWith("market://"))) {
        return null
    }

    val defaultLabel = when (matchedKey) {
        "vivo" -> "Vivo V-Appstore"
        "xiaomi" -> "Xiaomi GetApps"
        "samsung" -> "Samsung Galaxy Store"
        "oppo_realme_oneplus" -> "Oppo / Realme App Market"
        else -> "Indus Appstore"
    }
    val defaultPkg = when (matchedKey) {
        "vivo" -> "com.bbk.appstore"
        "xiaomi" -> "com.xiaomi.mipicks"
        "samsung" -> "com.sec.android.app.samsungapps"
        "oppo_realme_oneplus" -> "com.heytap.market"
        else -> "com.indus.appstore"
    }
    return OemStoreUpdateTarget(
        storeLabel = storeObj.optString("label").trim().ifBlank { defaultLabel },
        storePackage = storeObj.optString("packageName").trim().ifBlank { defaultPkg },
        updateUrl = url
    )
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.refreshOemStoreUpdateButton() {
    val btn = binding.cardUpdates.btnOemStoreUpdateSettings
    val target = resolveDeviceOemStoreTarget()
    if (target == null) {
        btn.visibility = View.GONE
        btn.setOnClickListener(null)
        return
    }
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    btn.visibility = View.VISIBLE
    btn.text = if (isEn) "🏪 Update via ${target.storeLabel}" else "🏪 ${target.storeLabel} से अपडेट करें"
    btn.setOnClickListener {
        runUiSafely("Open ${target.storeLabel}") {
            openOemStoreTarget(target)
        }
    }
}

private fun SettingsActivity.openOemStoreTarget(target: OemStoreUpdateTarget) {
    val uri = Uri.parse(target.updateUrl)
    val pkgOpened = if (target.storePackage.isNotBlank()) {
        runCatching {
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                setPackage(target.storePackage)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        }.isSuccess
    } else {
        false
    }
    if (!pkgOpened) {
        val fallbackOpened = runCatching {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }.isSuccess
        if (!fallbackOpened) {
            Toast.makeText(
                this,
                "Could not open ${target.storeLabel}. Use APK Update below instead.",
                Toast.LENGTH_LONG
            ).show()
        }
    }
}

internal fun SettingsActivity.runGoogleAuthToggle() {
    val hostActivity = this
    if (!GoogleSignInManager.isConfigured()) {
        Toast.makeText(hostActivity, "Google sign-in is not configured in this build.", Toast.LENGTH_LONG).show()
        return
    }
    binding.cardUpdates.btnGoogleAuth.isEnabled = false
    lifecycleScope.launch {
        try {
            if (GoogleSignInManager.currentUser(hostActivity) != null) {
                GoogleSignInManager.signOut(hostActivity)
                refreshGoogleAuthUi()
                Toast.makeText(hostActivity, "Signed out of Google", Toast.LENGTH_SHORT).show()
            } else {
                val isEn = AppPreferences.getStudyMedium(hostActivity) == StudyMedium.ENGLISH
                if (!GoogleSignInManager.confirmGuardianConsent(hostActivity, isEn)) {
                    return@launch
                }
                val result = GoogleSignInManager.signIn(hostActivity)
                refreshGoogleAuthUi()
                result.onSuccess { user ->
                    Toast.makeText(
                        hostActivity,
                        "Welcome, ${user.displayName.ifBlank { user.email.ifBlank { "Student" } }}!",
                        Toast.LENGTH_SHORT
                    ).show()
                }
                result.onFailure { err ->
                    Toast.makeText(
                        hostActivity,
                        "Google sign-in failed: ${err.message ?: "Please try again"}",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        } finally {
            if (!hostActivity.isFinishing && !hostActivity.isDestroyed) {
                binding.cardUpdates.btnGoogleAuth.isEnabled = true
            }
        }
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.shareInstalledApk() {
    val hostActivity = this
    binding.cardUpdates.btnShareAppApk.isEnabled = false
    val prevText = binding.cardUpdates.btnShareAppApk.text
    binding.cardUpdates.btnShareAppApk.text = "Preparing APK..."
    lifecycleScope.launch {
        try {
            val apkFile = ApkShareHelper.prepareInstalledApk(hostActivity)
            if (!isFinishing && !isDestroyed) {
                ApkShareHelper.launchApkShareChooser(hostActivity, apkFile)
            }
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e("SettingsActivity", "Could not share installed APK", ex)
            if (!isFinishing && !isDestroyed) {
                Toast.makeText(
                    hostActivity,
                    "Could not prepare APK for sharing: ${ex.localizedMessage ?: "Unknown error"}",
                    Toast.LENGTH_LONG
                ).show()
            }
        } finally {
            if (!isFinishing && !isDestroyed) {
                binding.cardUpdates.btnShareAppApk.isEnabled = true
                binding.cardUpdates.btnShareAppApk.text = prevText
            }
        }
    }
}


@SuppressLint("SetTextI18n")
internal fun SettingsActivity.runManualOtaCheck() {
    val hostActivity = this
    binding.cardUpdates.btnCheckOtaUpdates.isEnabled = false
    binding.cardUpdates.btnCheckOtaUpdates.text = "Syncing..."
    binding.cardUpdates.tvUpdateStatusBadge.text = "SYNCING"
    binding.cardUpdates.progressOtaSync.visibility = View.VISIBLE
    binding.cardUpdates.progressOtaSync.isIndeterminate = true
    binding.cardUpdates.progressOtaSync.progress = 0
    binding.cardUpdates.tvOtaStatus.visibility = View.VISIBLE
    binding.cardUpdates.tvOtaStatus.text = "Content updates now arrive via Offline Library class bundles."

    lifecycleScope.launch {
        try {
            val result = withContext(Dispatchers.IO) {
                OtaBundleManager.checkAndSyncOtaBundle(hostActivity, forceRefresh = true) { done, total, currentFile ->
                    runOnUiThread {
                        if (!isFinishing && !isDestroyed) {
                            if (total > 1) {
                                binding.cardUpdates.progressOtaSync.isIndeterminate = false
                                binding.cardUpdates.progressOtaSync.max = total
                                binding.cardUpdates.progressOtaSync.progress = done.coerceIn(0, total)
                                val pct = ((done * 100) / total).coerceIn(0, 100)
                                binding.cardUpdates.tvOtaStatus.text = "$currentFile ($done/$total · $pct%)"
                            } else {
                                binding.cardUpdates.progressOtaSync.isIndeterminate = true
                                binding.cardUpdates.tvOtaStatus.text = currentFile
                            }
                        }
                    }
                }
            }
            if (!isFinishing && !isDestroyed) {
                binding.cardUpdates.progressOtaSync.isIndeterminate = false
                binding.cardUpdates.progressOtaSync.max = 100
                binding.cardUpdates.progressOtaSync.progress = if (result.status == OtaSyncResult.Status.FAILED) 0 else 100
                if (result.status == OtaSyncResult.Status.FAILED) {
                    binding.cardUpdates.progressOtaSync.visibility = View.GONE
                    binding.cardUpdates.tvUpdateStatusBadge.text = "ERROR"
                } else {
                    binding.cardUpdates.tvUpdateStatusBadge.text =
                        if (result.status == OtaSyncResult.Status.UPDATED) "UPDATED" else "UP TO DATE"
                }
                binding.cardUpdates.tvOtaBundleVersion.text =
                    "Notes & UI Bundle: ${OtaBundleManager.getInstalledBundleVersion(hostActivity)}"
                binding.cardUpdates.tvOtaLastSynced.text = formatOtaLastSynced()
                binding.cardUpdates.tvOtaStatus.text = result.message
                refreshOemStoreUpdateButton()
                if (result.status == OtaSyncResult.Status.UPDATED) {
                    Toast.makeText(hostActivity, result.message, Toast.LENGTH_LONG).show()
                }
            }
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e("SettingsActivity", "OTA check failed", ex)
            if (!isFinishing && !isDestroyed) {
                binding.cardUpdates.progressOtaSync.visibility = View.GONE
                binding.cardUpdates.tvUpdateStatusBadge.text = "ERROR"
                binding.cardUpdates.tvOtaStatus.text = "OTA sync failed. Please try again."
            }
        } finally {
            if (!isFinishing && !isDestroyed) {
                val isEn = AppPreferences.getStudyMedium(hostActivity) == StudyMedium.ENGLISH
                binding.cardUpdates.btnCheckOtaUpdates.isEnabled = true
                binding.cardUpdates.btnCheckOtaUpdates.text = if (isEn) "⚡ OTA Sync" else "⚡ OTA अपडेट"
            }
        }
    }
}


@SuppressLint("SetTextI18n")
internal fun SettingsActivity.runManualUpdateCheck() {
    val hostActivity = this
    binding.cardUpdates.btnCheckUpdates.isEnabled = false
    binding.cardUpdates.btnCheckUpdates.text = "Checking..."
    binding.cardUpdates.tvUpdateStatus.visibility = View.VISIBLE
    binding.cardUpdates.tvUpdateStatus.text = "Contacting github.com/tanveer97082/AbhyasOs..."
    binding.cardUpdates.layoutReleaseDetails.visibility = View.GONE

    lifecycleScope.launch {
        try {
            when (val result = GitHubUpdater.checkLatestRelease(hostActivity)) {
                is UpdateCheckResult.UpdateAvailable -> {
                    val rel = result.release
                    latestRelease = rel
                    AppPreferences.setLastKnownRemoteTag(hostActivity, rel.tagName)
                    binding.cardUpdates.tvUpdateStatusBadge.text = "NEW APK"

                    binding.cardUpdates.tvUpdateStatus.text = "New version available on GitHub Releases!"
                    binding.cardUpdates.tvReleaseTitle.text =
                        "${rel.releaseName} (${rel.tagName})${if (rel.publishedAt.isNotEmpty()) " · ${rel.publishedAt}" else ""}"
                    binding.cardUpdates.tvReleaseSize.text =
                        "APK Asset: ${rel.apkName} (${GitHubUpdater.formatBytes(rel.apkSizeBytes)})"
                    binding.cardUpdates.tvReleaseNotes.text = rel.releaseNotes
                    binding.cardUpdates.progressDownload.visibility = View.GONE
                    binding.cardUpdates.tvDownloadProgress.visibility = View.GONE
                    binding.cardUpdates.btnDownloadInstallApk.isEnabled = true
                    binding.cardUpdates.btnDownloadInstallApk.text = getString(R.string.btn_download_install_apk)
                    binding.cardUpdates.layoutReleaseDetails.visibility = View.VISIBLE
                }

                is UpdateCheckResult.UpToDate -> {
                    latestRelease = null
                    AppPreferences.setLastKnownRemoteTag(hostActivity, result.latestTag)
                    binding.cardUpdates.tvUpdateStatusBadge.text = "LATEST"
                    binding.cardUpdates.tvUpdateStatus.text =
                        "You are up to date! Installed v${result.currentVersion} matches latest release (${result.latestTag})."
                }

                is UpdateCheckResult.NoApkInRelease -> {
                    latestRelease = null
                    binding.cardUpdates.tvUpdateStatus.text =
                        "Latest release (${result.latestTag}) does not contain an .apk asset yet."
                }

                is UpdateCheckResult.Error -> {
                    latestRelease = null
                    binding.cardUpdates.tvUpdateStatus.text = "Update check failed: ${result.message}"
                }
            }
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e("SettingsActivity", "Update check failed unexpectedly", ex)
            latestRelease = null
            if (!isFinishing && !isDestroyed) {
                binding.cardUpdates.tvUpdateStatus.text = "Update check failed. Please try again."
            }
        } finally {
            if (!isFinishing && !isDestroyed) {
                val isEn = AppPreferences.getStudyMedium(hostActivity) == StudyMedium.ENGLISH
                binding.cardUpdates.btnCheckUpdates.isEnabled = true
                binding.cardUpdates.btnCheckUpdates.text = if (isEn) "📦 APK Update" else "📦 APK अपडेट"
            }
        }
    }
}


@SuppressLint("SetTextI18n")
internal fun SettingsActivity.downloadAndInstallRelease(release: GitHubReleaseInfo) {
    val hostActivity = this
    binding.cardUpdates.btnDownloadInstallApk.isEnabled = false
    binding.cardUpdates.btnCheckUpdates.isEnabled = false
    binding.cardUpdates.btnDownloadInstallApk.text = "Downloading APK..."
    binding.cardUpdates.progressDownload.visibility = View.VISIBLE
    binding.cardUpdates.progressDownload.progress = 0
    binding.cardUpdates.tvDownloadProgress.visibility = View.VISIBLE
    binding.cardUpdates.tvDownloadProgress.text = "Starting download..."

    lifecycleScope.launch {
        try {
            val downloadResult = GitHubUpdater.downloadApk(
                context = hostActivity,
                release = release
            ) { pct, downloaded, total ->
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        binding.cardUpdates.progressDownload.progress = pct
                        val totalLabel = if (total > 0L) GitHubUpdater.formatBytes(total) else "..."
                        binding.cardUpdates.tvDownloadProgress.text =
                            "Downloading ${GitHubUpdater.formatBytes(downloaded)} / $totalLabel ($pct%)"
                    }
                }
            }

            downloadResult.onSuccess { apkFile ->
                AppPreferences.setReadyApkInfo(hostActivity, apkFile.absolutePath, release.tagName)
                binding.cardUpdates.progressDownload.progress = 100
                binding.cardUpdates.tvDownloadProgress.text = "Download complete. Ready to install!"
                pendingInstallApkFile = apkFile

                when (val installRes = GitHubUpdater.installApk(hostActivity, apkFile)) {
                    ApkInstallResult.InstallerLaunched -> {
                        binding.cardUpdates.btnDownloadInstallApk.text = "Install Triggered"
                    }
                    is ApkInstallResult.NeedsUnknownSourcesPermission -> {
                        Toast.makeText(
                            hostActivity,
                            "Grant 'Install unknown apps' permission to install the update.",
                            Toast.LENGTH_LONG
                        ).show()
                        unknownSourcesLauncher.launch(installRes.settingsIntent)
                    }
                    is ApkInstallResult.Error -> {
                        binding.cardUpdates.tvDownloadProgress.text = "Install error: ${installRes.message}"
                        Toast.makeText(hostActivity, installRes.message, Toast.LENGTH_LONG).show()
                    }
                }
            }.onFailure { err ->
                binding.cardUpdates.tvDownloadProgress.text = "Download failed: ${err.localizedMessage}"
                Toast.makeText(
                    hostActivity,
                    "APK download failed: ${err.localizedMessage}",
                    Toast.LENGTH_LONG
                ).show()
            }
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e("SettingsActivity", "APK download or install failed unexpectedly", ex)
            if (!isFinishing && !isDestroyed) {
                binding.cardUpdates.tvDownloadProgress.text = "Update failed. Please try again."
                Toast.makeText(hostActivity, "Update failed. Please try again.", Toast.LENGTH_LONG).show()
            }
        } finally {
            if (!isFinishing && !isDestroyed) {
                binding.cardUpdates.btnDownloadInstallApk.isEnabled = true
                binding.cardUpdates.btnCheckUpdates.isEnabled = true
                binding.cardUpdates.btnDownloadInstallApk.text = getString(R.string.btn_download_install_apk)
            }
        }
    }
}

