package com.bseb.revisionnotes

import android.content.ContentValues
import android.content.Intent
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.text.InputType
import android.util.Log
import android.view.View
import android.widget.EditText
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import com.bseb.revisionnotes.databinding.ActivitySettingsBinding
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.OutputStreamWriter

/**
 * Compact, Multi-Theme Settings screen for AbhyasOS:
 * 1. Appearance: 6 Themes + System Auto, Custom Accent Color, and 4-step Display Scale
 * 2. Study Medium & Multi-Select Active Subjects via clean dropdown pickers
 * 3. Reading & Exam Experience (Awake + Haptics)
 * 4. App Share (APK), Silent OTA Update & GitHub Releases Updater
 */
class SettingsActivity : AppCompatActivity() {

    internal lateinit var binding: ActivitySettingsBinding
    internal var latestRelease: GitHubReleaseInfo? = null
    internal var pendingInstallApkFile: File? = null
    internal var isUpdatingToggleUi: Boolean = false

    internal val subjectCatalog = listOf(
        Triple("biology", "जीव विज्ञान (Biology)", "Biology (जीव विज्ञान)"),
        Triple("physics", "भौतिकी (Physics)", "Physics (भौतिकी)"),
        Triple("chemistry", "रसायन विज्ञान (Chemistry)", "Chemistry (रसायन विज्ञान)"),
        Triple("mathematics", "गणित (Mathematics)", "Mathematics (गणित)"),
        Triple("english", "अंग्रेजी (English)", "English (अंग्रेजी)"),
        Triple("hindi", "हिंदी (Hindi)", "Hindi (हिंदी)"),
        Triple("urdu", "उर्दू (Urdu)", "Urdu (उर्दू)")
    )

    internal val accentPresets = listOf(
        "" to "Theme Default",
        "#0F4C5C" to "Deep Teal (#0F4C5C)",
        "#1D4ED8" to "Royal Blue (#1D4ED8)",
        "#059669" to "Emerald (#059669)",
        "#6D28D9" to "Violet (#6D28D9)",
        "#BE123C" to "Crimson (#BE123C)",
        "#B45309" to "Warm Amber (#B45309)",
        "CUSTOM" to "Custom Hex Color..."
    )

    internal val unknownSourcesLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
        runUiSafely("Complete APK installation") {
            val apkFile = pendingInstallApkFile
            if (apkFile != null && apkFile.exists()) {
                when (val res = GitHubUpdater.installApk(this, apkFile)) {
                    ApkInstallResult.InstallerLaunched -> {
                        pendingInstallApkFile = null
                    }
                    is ApkInstallResult.NeedsUnknownSourcesPermission -> {
                        Toast.makeText(
                            this,
                            "Please allow 'Install unknown apps' for AbhyasOS to complete the update.",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                    is ApkInstallResult.Error -> {
                        Toast.makeText(this, res.message, Toast.LENGTH_LONG).show()
                    }
                }
            }
        }
    }

    internal val overlayPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
        runUiSafely("Complete floating AI overlay setup") {
            val granted = Settings.canDrawOverlays(this)
            isUpdatingToggleUi = true
            if (granted) {
                AppPreferences.setFloatingAiBubbleEnabled(this, true)
                binding.cardOfflineAiModel.switchFloatingAiBubble.isChecked = true
                FloatingAiTutorService.start(this)
                Toast.makeText(this, "🤖 Floating AI Tutor Bubble enabled!", Toast.LENGTH_SHORT).show()
            } else {
                AppPreferences.setFloatingAiBubbleEnabled(this, false)
                binding.cardOfflineAiModel.switchFloatingAiBubble.isChecked = false
                Toast.makeText(
                    this,
                    "Overlay permission was not granted. You can still use the in-app AI Tutor.",
                    Toast.LENGTH_LONG
                ).show()
            }
            isUpdatingToggleUi = false
            refreshOfflineAiModelUi()
        }
    }

    internal val backupExportLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) exportBackupToUri(uri)
    }

    internal val backupRestoreLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) lifecycleScope.launch {
            try {
                val raw = withContext(Dispatchers.IO) {
                    contentResolver.openInputStream(uri)?.use { input ->
                        val maxBytes = 5 * 1024 * 1024
                        val out = java.io.ByteArrayOutputStream()
                        val buf = ByteArray(8192)
                        var total = 0
                        while (true) {
                            val read = input.read(buf)
                            if (read == -1) break
                            total += read
                            require(total <= maxBytes) { "Backup file exceeds 5 MB limit." }
                            out.write(buf, 0, read)
                        }
                        out.toString(Charsets.UTF_8.name())
                    } ?: throw IllegalStateException("Could not read the selected backup.")
                }
                withContext(Dispatchers.IO) {
                    AppPreferences.restoreBackupJson(this@SettingsActivity, raw)
                }
                AppPreferences.applyNightMode(AppPreferences.getThemeMode(this@SettingsActivity))
                refreshPreferenceControls()
                applyMediumLocalization()
                applyCurrentThemePalette()
                Toast.makeText(this@SettingsActivity, "Backup restored successfully.", Toast.LENGTH_LONG).show()
            } catch (ex: Exception) {
                Log.e("SettingsActivity", "Could not restore backup", ex)
                Toast.makeText(this@SettingsActivity, "Backup is invalid or could not be restored.", Toast.LENGTH_LONG).show()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        CrashLog.install(this)
        binding = ActivitySettingsBinding.inflate(layoutInflater)
        setContentView(binding.root)
        SystemBarInsets.apply(window, binding.settingsRoot, binding.settingsTopBar, binding.settingsContent)

        binding.btnSettingsBack.setOnClickListener { runUiSafely("Return to dashboard") { finish() } }
        binding.cardBackupStorage.root.visibility = View.GONE
        binding.cardStudyPrefs.tvStudentNameLbl.visibility = View.GONE
        binding.cardStudyPrefs.btnEditStudentName.visibility = View.GONE
        binding.cardStudyPrefs.tvStudyMediumLbl.visibility = View.GONE
        binding.cardStudyPrefs.btnSelectMedium.visibility = View.GONE
        binding.cardStudyPrefs.tvActiveSubjectsLbl.visibility = View.GONE
        binding.cardStudyPrefs.btnSelectSubjects.visibility = View.GONE
        binding.cardStudyPrefs.tvEvaluatorLbl.visibility = View.GONE

        setupAppearanceCard()
        setupStudyPreferencesCard()
        setupReadingPreferences()
        setupOfflineAiModelCard()
        setupFocusShieldAndWidgetCard()
        setupGitHubUpdaterCard()
        runUiSafely("Apply settings localization") { applyMediumLocalization() }
        runUiSafely("Apply settings theme") { applyCurrentThemePalette() }
    }

    override fun onResume() {
        super.onResume()
        runUiSafely("Refresh Focus Shield status") { refreshFocusShieldUi() }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        runUiSafely("Refresh settings theme") { applyCurrentThemePalette() }
    }


    internal fun runUiSafely(action: String, block: () -> Unit) {
        try {
            block()
        } catch (ex: Exception) {
            Log.e("SettingsActivity", "$action failed", ex)
            Toast.makeText(this, "$action could not be completed. Please try again.", Toast.LENGTH_LONG).show()
        }
    }

}
