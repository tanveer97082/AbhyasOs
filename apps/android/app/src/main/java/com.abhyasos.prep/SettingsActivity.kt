package com.abhyasos.prep

import android.app.Activity
import android.content.Context
import android.content.res.Configuration
import android.os.Bundle
import android.os.LocaleList
import android.provider.Settings
import android.util.Log
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import java.util.Locale
import androidx.lifecycle.lifecycleScope
import com.abhyasos.prep.databinding.ActivitySettingsBinding
import com.abhyasos.prep.databinding.IncludeSettingsFocusShieldBinding
import com.abhyasos.prep.databinding.SheetSettingsOfflineAiBinding
import com.abhyasos.prep.databinding.SheetSettingsOfflineStorageBinding
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File

/**
 * Clean, categorized Settings screen for AbhyasOS:
 * 1. Appearance: 8 Themes with live swatch gallery, Custom Accent Color, Display Scale
 * 2. Study & Offline Library: Class/Board/Subjects, Medium, Evaluator, Complete Offline Class Download & Storage Manager
 * 3. AI Tutor & OpenCode: BYO OpenCode API Key, AI Online Class launcher, Floating Bubble, On-Device AI Model
 * 4. Experience & Focus: Screen Awake, Haptics, Study Reminders & Quiet Hours, Focus Shield & Widget
 * 5. Account & App: Account sync, Share APK, APK Updates (& long-press LIVE for Owner Panel)
 */
class SettingsActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_ADMIN_MODE = "extra_admin_mode"
    }

    internal lateinit var binding: ActivitySettingsBinding
    internal var latestRelease: GitHubReleaseInfo? = null
    internal var pendingInstallApkFile: File? = null
    internal var isUpdatingToggleUi: Boolean = false
    internal var adminPanelScrollY: Int = 0

    /** Applies the saved app UI language to the given context before views inflate. */
    internal fun applyAppLocale(context: Context): Context {
        val locale = Locale(AppPreferences.getAppLanguage(context))
        Locale.setDefault(locale)
        val config = context.resources.configuration
        config.setLocales(LocaleList(locale))
        return context.createConfigurationContext(config)
    }

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(applyAppLocale(newBase))
    }

    internal var activeOfflineStorageBinding: SheetSettingsOfflineStorageBinding? = null
    internal var activeOfflineAiBinding: SheetSettingsOfflineAiBinding? = null
    internal var activeFocusShieldBinding: IncludeSettingsFocusShieldBinding? = null
    internal var urduTypeface: android.graphics.Typeface? = null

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

    internal val profileLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { res ->
        if (res.resultCode == Activity.RESULT_OK) {
            runUiSafely("Refresh study preferences") {
                applyMediumLocalization()
                applyCurrentThemePalette()
            }
        }
    }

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
                            getString(R.string.perm_install_unknown_apps),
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

    internal val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        runUiSafely("Complete notification permission setup") {
            if (granted) {
                AppPreferences.setNotificationsEnabled(this, true)
                Toast.makeText(this, "🔔 Study reminders enabled", Toast.LENGTH_SHORT).show()
            } else {
                AppPreferences.setNotificationsEnabled(this, false)
                Toast.makeText(
                    this,
                    "Notifications permission denied — reminders will not arrive until you allow them in App info → Notifications.",
                    Toast.LENGTH_LONG
                ).show()
            }
            refreshRemindersSummaryUi()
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
                            total += read
                            require(total <= maxBytes) { "Backup file exceeds 5 MB limit." }
                            out.write(buf, 0, read)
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

        setupProfileAndAccountSection()
        setupAppearanceSection()
        setupStudyAndOfflineSection()
        setupAiAndOpenCodeSection()
        setupExperienceAndFocusSection()
        setupAppAndUpdatesSection()
        setupAdminControlsSection()

        runUiSafely("Apply settings localization") { applyMediumLocalization() }
        runUiSafely("Apply settings theme") { applyCurrentThemePalette() }
    }

    override fun onResume() {
        super.onResume()
        runUiSafely("Refresh settings state") {
            applyMediumLocalization()
            applyCurrentThemePalette()
        }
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
