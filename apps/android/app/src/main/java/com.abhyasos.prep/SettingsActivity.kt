package com.abhyasos.prep

import android.content.res.Configuration
import android.os.Bundle
import android.provider.Settings
import android.util.Log
import android.view.View
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.abhyasos.prep.databinding.ActivitySettingsBinding
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import org.json.JSONObject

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
    // Retains the native admin (Master Owner) control panel scroll position so
    // reopening the panel after rotation/back navigation restores the last scroll.
    internal var adminPanelScrollY: Int = 0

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

    internal val backupServerRestoreLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) lifecycleScope.launch {
            try {
                val raw = withContext(Dispatchers.IO) {
                    contentResolver.openInputStream(uri)?.use { input ->
                        val maxBytes = 5 * 1024 * 1024
                        val out = ByteArrayOutputStream()
                        val buf = ByteArray(8192)
                        var total = 0
                        while (true) {
                            val read = input.read(buf)
                            if (read == -1) break
                            require(total <= maxBytes) { "Backup file exceeds 5 MB limit." }
                            out.write(buf, 0, read)
                            total += read
                        }
                        out.toString(Charsets.UTF_8.name())
                    } ?: throw IllegalStateException("Could not read the selected backup.")
                }
                val parsed = JSONObject(raw)
                val sections = mutableListOf<String>()
                val preview = mutableListOf<String>()
                val manifest = parsed.optJSONObject("manifest")
                val sectionsArr = manifest?.optJSONArray("sections")
                if (sectionsArr != null) {
                    for (i in 0 until sectionsArr.length()) {
                        val s = sectionsArr.optString(i)
                        if (listOf("database", "settings", "notes_content", "media", "layouts", "theme").contains(s)) {
                            sections.add(s)
                            preview.add("$s: ${serverBackupSectionCount(parsed, s)} item(s)")
                        }
                    }
                } else {
                    val tables = parsed.optJSONObject("tables")
                    if (tables != null) {
                        val keys = tables.keys()
                        while (keys.hasNext()) {
                            val k = keys.next()
                            if (listOf("users", "role_permissions", "site_settings", "teams", "content_reports", "admin_audit_logs").contains(k)) {
                                sections.add("database.$k")
                                preview.add("$k: ${tables.optJSONArray(k)?.length() ?: 0} row(s)")
                            }
                        }
                    }
                }
                if (sections.isEmpty()) {
                    Toast.makeText(this@SettingsActivity, "No restorable sections found in the backup.", Toast.LENGTH_LONG).show()
                    return@launch
                }
                MaterialAlertDialogBuilder(this@SettingsActivity)
                    .setTitle("📥 Confirm Server Restore?")
                    .setMessage("This will restore the server backup sections:\n${sections.joinToString(prefix = "\n• ")}\n\n${preview.joinToString("\n")}")
                    .setNegativeButton("Cancel", null)
                    .setPositiveButton("Restore") { _, _ ->
                        lifecycleScope.launch {
                            try {
                                val res = AdminPanelManager.importBackup(this@SettingsActivity, raw, sections)
                                Toast.makeText(
                                    this@SettingsActivity,
                                    if (res.isSuccess) "✓ Server backup restored." else "Restore failed: ${res.exceptionOrNull()?.message}",
                                    Toast.LENGTH_LONG
                                ).show()
                            } catch (ex: Exception) {
                                Toast.makeText(this@SettingsActivity, "Restore failed: ${ex.message ?: "unknown error"}", Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                    .show()
            } catch (ex: Exception) {
                Log.e("SettingsActivity", "Could not restore server backup", ex)
                Toast.makeText(this@SettingsActivity, "Backup is invalid or could not be restored.", Toast.LENGTH_LONG).show()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        SystemBarInsets.enableEdgeToEdgeForTheme(this)
        CrashLog.install(this)
        binding = ActivitySettingsBinding.inflate(layoutInflater)
        setContentView(binding.root)
        SystemBarInsets.apply(
            window = window,
            root = binding.settingsRoot,
            header = binding.settingsTopBar,
            bottomInsetView = binding.settingsContent,
            applyImeToBottomView = true
        )

        binding.btnSettingsBack.setOnClickListener { runUiSafely("Return to dashboard") { finish() } }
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
        setupBackupStorageCard()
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

    /**
     * Counts the items in a server backup section, used for the restore preview.
     */
    private fun serverBackupSectionCount(parsed: JSONObject, section: String): Int = when (section) {
        "database" -> {
            val db = parsed.optJSONObject("database") ?: JSONObject()
            var total = 0
            val keys = db.keys()
            while (keys.hasNext()) {
                total += (db.optJSONArray(keys.next())?.length() ?: 0)
            }
            total
        }
        "settings", "theme" -> parsed.optJSONObject(section)?.length() ?: 0
        "layouts" -> 1
        "notes_content" -> parsed.optJSONObject("notes_content")?.length() ?: 0
        "media" -> parsed.optJSONArray("media")?.length() ?: 0
        else -> 0
    }

}
