package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import android.view.View
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.util.Locale

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.setupAppAndUpdatesSection() {
    val installedVersion = getInstalledAppVersion()
    binding.cardUpdates.tvInstalledVersion.text =
        "v${installedVersion.name.removePrefix("v").removePrefix("V")} (Build ${installedVersion.code})"
    binding.cardUpdates.tvUpdateStatusBadge.text = "LIVE"

    refreshOemStoreUpdateButton()
    refreshGoogleAuthUi()

    binding.cardUpdates.rowGoogleAuth.setOnClickListener {
        runUiSafely("Google sign-in") { runGoogleAuthToggle() }
    }

    binding.cardUpdates.rowInstalledVersion.setOnClickListener {
        runUiSafely("Show installed version") {
            Toast.makeText(
                this,
                "Installed version: v${installedVersion.name.removePrefix("v").removePrefix("V")} (Build ${installedVersion.code})",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    binding.cardUpdates.rowShareApk.setOnClickListener {
        runUiSafely("Share App APK") { shareInstalledApk() }
    }

    binding.cardUpdates.rowDownloadApk.setOnClickListener {
        runUiSafely("Download APK") { runManualUpdateCheck() }
    }

    binding.cardUpdates.rowCheckUpdates.setOnClickListener {
        runUiSafely("Check for updates") { runManualUpdateCheck() }
    }

    binding.cardUpdates.rowGitHubRepo.setOnClickListener {
        runUiSafely("Open GitHub repo") {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/tanveer97082/AbhyasOs")).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        }
    }

    binding.cardUpdates.rowReportIssue.setOnClickListener {
        runUiSafely("Open GitHub issues") {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/tanveer97082/AbhyasOs/issues")).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        }
    }

    // Preserve Master Owner Control Panel entry on long-press of the LIVE status badge.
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
    val isEn = resources.configuration.locale.language == "en"
    val user = GoogleSignInManager.currentUser(this)
    if (user != null) {
        val role = GoogleSignInManager.getResolvedUserRole(this)
        val isAdmin = GoogleSignInManager.isAdmin(this)
        val rolePrefix = when {
            role == "super_admin" || role == "owner" -> "👑 Owner"
            isAdmin -> "👑 Admin"
            role != "student" -> role.replaceFirstChar { it.uppercase() }
            else -> "Google"
        }
        binding.cardUpdates.tvAuthTitle.text = if (isEn) "Signed in · Tap to Sign Out" else "लॉग-इन सक्रिय · साइन आउट करने के लिए टैप करें"
        binding.cardUpdates.tvGoogleAuthStatus.text =
            "$rolePrefix: " + user.email.ifBlank { user.displayName.ifBlank { "Account linked" } }
    } else {
        binding.cardUpdates.tvAuthTitle.text = if (isEn) "Sign in with Google" else "Google से साइन इन करें"
        binding.cardUpdates.tvGoogleAuthStatus.text = if (GoogleSignInManager.isConfigured()) {
            if (isEn) "Personal Cloud Vault & cross-device sync" else "क्लाउड बैकअप और सिंक के लिए"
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
    val row = binding.cardUpdates.rowOemStoreUpdate
    val div = binding.cardUpdates.divOemStore
    val target = resolveDeviceOemStoreTarget()
    if (target == null) {
        row.visibility = View.GONE
        div.visibility = View.GONE
        row.setOnClickListener(null)
        return
    }
    val isEn = resources.configuration.locale.language == "en"
    row.visibility = View.VISIBLE
    div.visibility = View.VISIBLE
    binding.cardUpdates.tvOemTitle.text = if (isEn) "Update via ${target.storeLabel}" else "${target.storeLabel} से अपडेट करें"
    row.setOnClickListener {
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
                "Could not open ${target.storeLabel}. Use APK Update above instead.",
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
    binding.cardUpdates.rowGoogleAuth.isEnabled = false
    lifecycleScope.launch {
        try {
            val lang = appLanguage()
            val isEn = lang == "en"
            val isUr = lang == "ur"
            if (GoogleSignInManager.currentUser(hostActivity) != null) {
                GoogleSignInManager.signOut(hostActivity)
                refreshGoogleAuthUi()
                Toast.makeText(
                    hostActivity,
                    if (isUr) "گوگل سے باہر نکلا گیا" else if (isEn) "Signed out of Google" else "Google से साइन आउट हो गया",
                    Toast.LENGTH_SHORT
                ).show()
            } else {
                if (!GoogleSignInManager.confirmPolicyConsent(hostActivity, isEn)) {
                    return@launch
                }
                val result = GoogleSignInManager.signIn(hostActivity)
                refreshGoogleAuthUi()
                result.onSuccess { user ->
                    val name = user.displayName.ifBlank { user.email.ifBlank { when {
                        isUr -> "طالب علم"
                        isEn -> "Student"
                        else -> "छात्र"
                    } } }
                    Toast.makeText(
                        hostActivity,
                        if (isUr) "خوش آمدید، $name!" else if (isEn) "Welcome, $name!" else "स्वागत है, $name!",
                        Toast.LENGTH_SHORT
                    ).show()
                }
                result.onFailure { err ->
                    Toast.makeText(
                        hostActivity,
                        if (isUr) "گوگل سائن इन نाकام: ${err.message ?: "دوبارہ کوشش کریں"}" else if (isEn) "Google sign-in failed: ${err.message ?: "Please try again"}" else "Google साइन इन विफल: ${err.message ?: "पुनः प्रयास करें"}",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        } finally {
            if (!hostActivity.isFinishing && !hostActivity.isDestroyed) {
                binding.cardUpdates.rowGoogleAuth.isEnabled = true
            }
        }
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.shareInstalledApk() {
    val hostActivity = this
    binding.cardUpdates.rowShareApk.isEnabled = false
    val prevText = binding.cardUpdates.tvShareTitle.text
    binding.cardUpdates.tvShareTitle.text = "Preparing APK..."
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
                binding.cardUpdates.rowShareApk.isEnabled = true
                binding.cardUpdates.tvShareTitle.text = prevText
            }
        }
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.runManualUpdateCheck() {
    val hostActivity = this
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
    binding.cardUpdates.rowCheckUpdates.isEnabled = false
    binding.cardUpdates.tvUpdateStatus.text = getString(R.string.checking_github_repo)
    binding.cardUpdates.layoutReleaseDetails.visibility = View.GONE

    lifecycleScope.launch {
        try {
            when (val result = GitHubUpdater.checkLatestRelease(hostActivity)) {
                is UpdateCheckResult.UpdateAvailable -> {
                    val rel = result.release
                    latestRelease = rel
                    AppPreferences.setLastKnownRemoteTag(hostActivity, rel.tagName)
                    binding.cardUpdates.tvUpdateStatusBadge.text = if (isUr) "نیا APK" else "NEW APK"

                    binding.cardUpdates.tvUpdateStatus.text = if (isUr) {
                        "گٹ Hub ریلیز پر نیا ورژن دستیاب ہے!"
                    } else {
                        "New version available on GitHub Releases!"
                    }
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
                    binding.cardUpdates.tvUpdateStatusBadge.text = if (isUr) "تازہ ترین" else "LATEST"
                    binding.cardUpdates.tvUpdateStatus.text =
                        if (isUr) "اپ ٹو ڈیٹ! v${result.currentVersion} (${result.latestTag})"
                        else "Up to date! v${result.currentVersion} (${result.latestTag})"
                }

                is UpdateCheckResult.NoApkInRelease -> {
                    latestRelease = null
                    binding.cardUpdates.tvUpdateStatus.text =
                        if (isUr) "تازہ ترین ریلیز (.apk اثاثہ شامل نہیں) ${result.latestTag}۔"
                        else "Latest release (${result.latestTag}) does not contain an .apk asset yet."
                }

                is UpdateCheckResult.Error -> {
                    latestRelease = null
                    binding.cardUpdates.tvUpdateStatus.text = if (isUr) {
                        "اپڈیٹ چیک ناکام: ${result.message}"
                    } else {
                        "Update check failed: ${result.message}"
                    }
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
                binding.cardUpdates.rowCheckUpdates.isEnabled = true
            }
        }
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.downloadAndInstallRelease(release: GitHubReleaseInfo) {
    val hostActivity = this
    binding.cardUpdates.btnDownloadInstallApk.isEnabled = false
    binding.cardUpdates.rowCheckUpdates.isEnabled = false
    binding.cardUpdates.btnDownloadInstallApk.text = "Downloading APK..."
    binding.cardUpdates.progressDownload.visibility = View.VISIBLE
    binding.cardUpdates.progressDownload.progress = 0
    binding.cardUpdates.tvDownloadProgress.visibility = View.VISIBLE
    binding.cardUpdates.tvDownloadProgress.text = "Starting download..."

    lifecycleScope.launch {
        var installLaunched = false
        try {
            val cachedApk = withContext(Dispatchers.IO) {
                val readyPath = AppPreferences.getReadyApkPath(hostActivity)
                val readyTag = AppPreferences.getReadyApkTag(hostActivity)
                val candidate = if (readyPath.isNotBlank()) File(readyPath) else null
                if (candidate != null &&
                    readyTag.equals(release.tagName, ignoreCase = true) &&
                    candidate.name == release.apkName &&
                    GitHubUpdater.isReleaseApkFileValid(candidate, release.apkSizeBytes, release.apkSha256)
                ) {
                    candidate
                } else {
                    null
                }
            }

            val downloadResult = if (cachedApk != null) {
                Result.success(cachedApk)
            } else {
                GitHubUpdater.downloadApk(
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
            }

            downloadResult.onSuccess { apkFile ->
                AppPreferences.setReadyApkInfo(hostActivity, apkFile.absolutePath, release.tagName)
                binding.cardUpdates.progressDownload.progress = 100
                binding.cardUpdates.tvDownloadProgress.text = "Download complete. Ready to install!"
                pendingInstallApkFile = apkFile

                when (val installRes = GitHubUpdater.installApk(hostActivity, apkFile)) {
                    ApkInstallResult.InstallerLaunched -> {
                        installLaunched = true
                        binding.cardUpdates.btnDownloadInstallApk.text = "Install Triggered"
                    }
                    is ApkInstallResult.NeedsUnknownSourcesPermission -> {
                        val opened = GitHubUpdater.launchUnknownSourcesSettings(
                            hostActivity,
                            unknownSourcesLauncher,
                            installRes.settingsIntent
                        )
                        val msg = if (opened) {
                            "Allow 'Install unknown apps' for AbhyasOS, then tap Install APK."
                        } else {
                            "Open Android Settings → Apps → AbhyasOS → Install unknown apps, then tap Install APK."
                        }
                        binding.cardUpdates.tvDownloadProgress.text = msg
                        Toast.makeText(hostActivity, msg, Toast.LENGTH_LONG).show()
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
                val detail = ex.localizedMessage?.takeIf { it.isNotBlank() } ?: "Please try again."
                binding.cardUpdates.tvDownloadProgress.text = "Update failed: $detail"
                Toast.makeText(hostActivity, "Update failed: $detail", Toast.LENGTH_LONG).show()
            }
        } finally {
            if (!isFinishing && !isDestroyed) {
                binding.cardUpdates.btnDownloadInstallApk.isEnabled = true
                binding.cardUpdates.rowCheckUpdates.isEnabled = true
                binding.cardUpdates.btnDownloadInstallApk.text = when {
                    installLaunched -> "Install Downloaded APK"
                    pendingInstallApkFile?.exists() == true -> "Install Downloaded APK"
                    else -> getString(R.string.btn_download_install_apk)
                }
            }
        }
    }
}
