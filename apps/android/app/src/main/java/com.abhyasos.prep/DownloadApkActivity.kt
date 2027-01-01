package com.abhyasos.prep

import android.content.Intent
import android.content.res.ColorStateList
import android.net.Uri
import android.os.Bundle
import android.text.method.LinkMovementMethod
import android.view.View
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.abhyasos.prep.databinding.ActivityApkDownloadBinding
import com.abhyasos.prep.theme.NativeThemePalette
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import kotlin.Result

/**
 * Dedicated "Download APK" page for AbhyasOS.
 *
 * Shows the installed version, latest GitHub Release version, size, SHA-256
 * checksum and release notes in one place, with a "Download APK" action that
 * streams the release asset through [GitHubUpdater.downloadApk] (SHA-256 +
 * signature verified) and an "Install APK" action that launches Android's
 * package installer via [GitHubUpdater.installApk].
 *
 * "View on GitHub" / "Report Issue" / "All releases" open the GitHub repo in a
 * browser. Repo URLs are hardcoded here (matching GitHubUpdater.kt's repo) so
 * the UI layer stays independent of the network layer.
 */
class DownloadApkActivity : AppCompatActivity() {

    internal lateinit var binding: ActivityApkDownloadBinding
    internal lateinit var palette: NativeThemePalette

    private const val GITHUB_REPO = "https://github.com/tanveer97082/AbhyasOs"
    private const val GITHUB_ISSUES = "https://github.com/tanveer97082/AbhyasOs/issues"
    private const val GITHUB_RELEASES = "https://github.com/tanveer97082/AbhyasOs/releases"

    private val dangerColor = android.graphics.Color.parseColor("#DC2626")
    private val successColor = android.graphics.Color.parseColor("#059669")

    private var latestRelease: GitHubReleaseInfo? = null
    private var downloadedApk: File? = null
    private var checkJob: Job? = null
    private var downloadJob: Job? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        SystemBarInsets.enableEdgeToEdgeForTheme(this)
        CrashLog.install(this)

        binding = ActivityApkDownloadBinding.inflate(layoutInflater)
        setContentView(binding.root)

        SystemBarInsets.apply(
            window = window,
            root = binding.apkDownloadRoot,
            header = binding.apkDownloadTopBar
        ) { snapshot ->
            binding.apkDownloadContentInner.setPadding(snapshot.left, 12, snapshot.right, 28)
        }

        palette = NativeThemePaletteResolver.resolve(this)

        binding.btnApkDownloadBack.setOnClickListener { finish() }

        binding.btnApkDownloadDownload.setOnClickListener {
            val rel = latestRelease ?: return@setOnClickListener
            startDownload(rel)
        }

        binding.btnApkDownloadInstall.setOnClickListener {
            installDownloadedApk()
        }

        binding.btnApkDownloadViewGithub.setOnClickListener { openUrl(GITHUB_REPO) }
        binding.btnApkDownloadReportIssue.setOnClickListener { openUrl(GITHUB_ISSUES) }
        binding.btnApkDownloadAllReleases.setOnClickListener { openUrl(GITHUB_RELEASES) }

        applyTheme()
        refreshInstalledVersion()
        checkForUpdates()
    }

    override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
        super.onConfigurationChanged(newConfig)
        // configChanges keeps the activity (and any in-flight download job) alive
        // across rotations; just re-apply the theme palette.
        palette = NativeThemePaletteResolver.resolve(this)
        applyTheme()
    }

    override fun onDestroy() {
        checkJob?.cancel()
        downloadJob?.cancel()
        super.onDestroy()
    }

    private fun applyTheme() {
        val isLightTopBar = NativeThemePaletteResolver.isLightColorInt(palette.topBarBg)
        val topBarInk = if (isLightTopBar) android.graphics.Color.parseColor("#0F172A") else android.graphics.Color.WHITE
        val onAccent = NativeThemePaletteResolver.contrastInkFor(palette.accentColor)

        binding.apkDownloadRoot.setBackgroundColor(palette.surfaceBg)
        binding.apkDownloadTopBar.setBackgroundColor(palette.topBarBg)
        binding.tvApkDownloadTopTitle.setTextColor(topBarInk)
        binding.btnApkDownloadBack.setTextColor(topBarInk)

        listOf(binding.cardApkVersion, binding.cardApkReleaseNotes).forEach { card ->
            card.setCardBackgroundColor(palette.panelBg)
            card.strokeColor = palette.borderColor
        }

        binding.tvApkDownloadSub.setTextColor(palette.secondaryInk)
        binding.tvApkVersionHeading.setTextColor(palette.primaryInk)

        listOf(
            binding.lblApkInstalledVersion to binding.tvApkVersionInstalled,
            binding.lblApkLatestVersion to binding.tvApkVersionLatest,
            binding.lblApkSize to binding.tvApkSize,
            binding.lblApkSha256 to binding.tvApkSha256
        ).forEach { (label, value) ->
            label.setTextColor(palette.secondaryInk)
            value.setTextColor(palette.primaryInk)
        }

        binding.tvApkReleaseNotes.setTextColor(palette.primaryInk)
        binding.tvApkDownloadStatus.setTextColor(palette.secondaryInk)

        binding.btnApkDownloadDownload.apply {
            backgroundTintList = ColorStateList.valueOf(palette.accentColor)
            setTextColor(onAccent)
            strokeWidth = 0f
        }
        binding.btnApkDownloadInstall.apply {
            backgroundTintList = ColorStateList.valueOf(palette.accentColor)
            setTextColor(onAccent)
            strokeWidth = 0f
        }
        listOf(
            binding.btnApkDownloadViewGithub,
            binding.btnApkDownloadReportIssue,
            binding.btnApkDownloadAllReleases
        ).forEach { btn ->
            btn.strokeColor = ColorStateList.valueOf(palette.borderColor)
            btn.setTextColor(palette.primaryInk)
            btn.backgroundTintList = ColorStateList.valueOf(palette.panelBg)
        }

        binding.progApkDownload.progressTintList = ColorStateList.valueOf(palette.accentColor)
        binding.progApkDownload.progressBackgroundTintList = ColorStateList.valueOf(palette.borderColor)
    }

    private fun refreshInstalledVersion() {
        val installed = this.getInstalledAppVersion()
        binding.tvApkVersionInstalled.text = installed.name.ifBlank { "\u2014" }
    }

    private fun checkForUpdates() {
        checkJob?.cancel()
        binding.progApkDownload.visibility = View.VISIBLE
        binding.progApkDownload.isIndeterminate = true
        binding.tvApkDownloadStatus.text = getString(R.string.apk_checking)
        binding.tvApkDownloadStatus.setTextColor(palette.secondaryInk)
        binding.btnApkDownloadDownload.isEnabled = false

        checkJob = lifecycleScope.launch {
            val result = GitHubUpdater.checkLatestRelease(this@DownloadApkActivity)
            withContext(Dispatchers.Main) {
                binding.progApkDownload.visibility = View.GONE
                binding.progApkDownload.isIndeterminate = false
                binding.btnApkDownloadDownload.isEnabled = true
                when (result) {
                    is GitHubUpdater.UpdateCheckResult.UpdateAvailable -> bindRelease(result.release)
                    is GitHubUpdater.UpdateCheckResult.UpToDate -> onUpToDate(result.latestTag)
                    is GitHubUpdater.UpdateCheckResult.NoApkInRelease -> onNoApkInRelease(result.latestTag)
                    is GitHubUpdater.UpdateCheckResult.Error -> onCheckError(result.message)
                }
            }
        }
    }

    private fun bindRelease(release: GitHubReleaseInfo) {
        latestRelease = release
        binding.tvApkVersionLatest.text = release.tagName.ifBlank { release.releaseName }.ifBlank { "\u2014" }
        binding.tvApkSize.text = GitHubUpdater.formatBytes(release.apkSizeBytes)
        binding.tvApkSha256.text = release.apkSha256.ifBlank { getString(R.string.apk_sha256_none) }

        val notes = release.releaseNotes.trim()
        if (notes.isEmpty()) {
            binding.tvApkReleaseNotes.text = "\u2014"
            binding.cardApkReleaseNotes.visibility = View.GONE
        } else {
            binding.tvApkReleaseNotes.text = notes
            binding.tvApkReleaseNotes.movementMethod = LinkMovementMethod.getInstance()
            binding.cardApkReleaseNotes.visibility = View.VISIBLE
        }

        binding.tvApkDownloadStatus.text = getString(R.string.apk_update_available)
        binding.tvApkDownloadStatus.setTextColor(palette.accentColor)
        binding.btnApkDownloadDownload.isEnabled = true
    }

    private fun onUpToDate(latestTag: String) {
        latestRelease = null
        binding.tvApkVersionLatest.text = latestTag.ifBlank { "\u2014" }
        binding.tvApkSize.text = "\u2014"
        binding.tvApkSha256.text = "\u2014"
        binding.tvApkReleaseNotes.text = "\u2014"
        binding.cardApkReleaseNotes.visibility = View.GONE
        binding.tvApkDownloadStatus.text = getString(R.string.apk_up_to_date)
        binding.tvApkDownloadStatus.setTextColor(palette.accentColor)
        binding.btnApkDownloadDownload.isEnabled = false
    }

    private fun onNoApkInRelease(latestTag: String) {
        latestRelease = null
        binding.tvApkVersionLatest.text = latestTag.ifBlank { "\u2014" }
        binding.tvApkSize.text = "\u2014"
        binding.tvApkSha256.text = "\u2014"
        binding.tvApkReleaseNotes.text = "\u2014"
        binding.cardApkReleaseNotes.visibility = View.GONE
        binding.tvApkDownloadStatus.text = getString(R.string.apk_no_apk_in_release)
        binding.tvApkDownloadStatus.setTextColor(palette.secondaryInk)
        binding.btnApkDownloadDownload.isEnabled = false
    }

    private fun onCheckError(message: String) {
        latestRelease = null
        binding.tvApkVersionLatest.text = "\u2014"
        binding.tvApkSize.text = "\u2014"
        binding.tvApkSha256.text = "\u2014"
        binding.tvApkReleaseNotes.text = "\u2014"
        binding.cardApkReleaseNotes.visibility = View.GONE
        binding.tvApkDownloadStatus.text = message
        binding.tvApkDownloadStatus.setTextColor(dangerColor)
        binding.btnApkDownloadDownload.isEnabled = true
        Toast.makeText(
            this,
            "${getString(R.string.apk_download_failed)}: $message",
            Toast.LENGTH_LONG
        ).show()
    }

    private fun startDownload(release: GitHubReleaseInfo) {
        downloadJob?.cancel()
        downloadedApk = null
        binding.btnApkDownloadInstall.visibility = View.GONE
        binding.btnApkDownloadDownload.isEnabled = false
        binding.progApkDownload.visibility = View.VISIBLE
        binding.progApkDownload.progress = 0
        binding.progApkDownload.isIndeterminate = false
        binding.tvApkDownloadStatus.text = getString(R.string.apk_downloading, 0)
        binding.tvApkDownloadStatus.setTextColor(palette.secondaryInk)

        downloadJob = lifecycleScope.launch {
            val result = GitHubUpdater.downloadApk(
                this@DownloadApkActivity,
                release
            ) { pct, _, _ ->
                // GitHubUpdater already posts onProgress to the main thread
                binding.progApkDownload.progress = pct
                binding.tvApkDownloadStatus.text = getString(R.string.apk_downloading, pct)
            }
            withContext(Dispatchers.Main) {
                binding.progApkDownload.visibility = View.GONE
                binding.btnApkDownloadDownload.isEnabled = true
                when (result) {
                    is Result.Success<*> -> {
                        downloadedApk = (result as Result.Success<File>).data
                        binding.tvApkDownloadStatus.text = getString(R.string.apk_download_done)
                        binding.tvApkDownloadStatus.setTextColor(successColor)
                        binding.btnApkDownloadInstall.visibility = View.VISIBLE
                        binding.btnApkDownloadDownload.visibility = View.GONE
                        Toast.makeText(
                            this@DownloadApkActivity,
                            R.string.apk_download_done,
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                    is Result.Failure<*> -> {
                        binding.tvApkDownloadStatus.text = getString(R.string.apk_download_failed)
                        binding.tvApkDownloadStatus.setTextColor(dangerColor)
                        val msg = result.exception?.message ?: ""
                        Toast.makeText(
                            this@DownloadApkActivity,
                            "${getString(R.string.apk_download_failed)}: $msg",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                }
            }
        }
    }

    private fun installDownloadedApk() {
        val file = downloadedApk ?: return
        val result = GitHubUpdater.installApk(this, file)
        when (result) {
            is GitHubUpdater.ApkInstallResult.InstallerLaunched -> {
                Toast.makeText(this, "APK installer launched.", Toast.LENGTH_SHORT).show()
            }
            is GitHubUpdater.ApkInstallResult.NeedsUnknownSourcesPermission -> {
                Toast.makeText(
                    this,
                    getString(R.string.apk_unknown_sources),
                    Toast.LENGTH_LONG
                ).show()
                startActivity(result.settingsIntent)
            }
            is GitHubUpdater.ApkInstallResult.Error -> {
                Toast.makeText(
                    this,
                    "Install failed: ${result.message}",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
    }

    private fun openUrl(url: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (packageManager.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY) != null) {
            startActivity(intent)
        } else {
            Toast.makeText(
                this,
                "No browser app found to open $url",
                Toast.LENGTH_SHORT
            ).show()
        }
    }
}
