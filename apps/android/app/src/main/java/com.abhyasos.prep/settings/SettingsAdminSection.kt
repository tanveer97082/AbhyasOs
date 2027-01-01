package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.TypedValue
import android.view.View
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.launch
import java.util.Locale

private val ADMIN_STAFF_ROLES = setOf(
    "super_admin", "admin", "tutor", "mentor", "tester", "owner"
)

internal fun SettingsActivity.isAdminSettingsMode(): Boolean {
    if (intent?.hasExtra(SettingsActivity.EXTRA_ADMIN_MODE) == true) {
        return intent.getBooleanExtra(SettingsActivity.EXTRA_ADMIN_MODE, false)
    }
    val resolvedRole = GoogleSignInManager.getResolvedUserRole(this)
        .trim()
        .lowercase(Locale.ENGLISH)
    return GoogleSignInManager.isAdmin(this) || resolvedRole in ADMIN_STAFF_ROLES
}

internal fun SettingsActivity.applyAdminRoleVisibility() {
    val isAdmin = isAdminSettingsMode()
    binding.tvCatAdmin.visibility = if (isAdmin) View.VISIBLE else View.GONE
    binding.cardAdminControls.root.visibility = if (isAdmin) View.VISIBLE else View.GONE

    if (isAdmin) {
        binding.tvCatStudy.visibility = View.GONE
        binding.cardStudyPrefs.root.visibility = View.GONE
        binding.tvCatAi.visibility = View.GONE
        binding.cardOfflineAiModel.root.visibility = View.GONE
        binding.tvCatExperience.visibility = View.GONE
        binding.cardReadingPrefs.root.visibility = View.GONE
    } else {
        binding.tvCatStudy.visibility = View.VISIBLE
        binding.cardStudyPrefs.root.visibility = View.VISIBLE
        binding.tvCatExperience.visibility = View.VISIBLE
        binding.cardReadingPrefs.root.visibility = View.VISIBLE
        val aiTutorAllowed = AppPreferences.isFeatureEnabledCached(this, "ai_tutor")
        val aiModelDlAllowed = AppPreferences.isFeatureEnabledCached(this, "ai_model_download")
        binding.tvCatAi.visibility = if (aiTutorAllowed || aiModelDlAllowed) View.VISIBLE else View.GONE
        binding.cardOfflineAiModel.root.visibility =
            if (aiTutorAllowed || aiModelDlAllowed) View.VISIBLE else View.GONE
    }
}

internal fun SettingsActivity.setupAdminControlsSection() {
    binding.cardAdminControls.rowAdminMasterPanel.setOnClickListener {
        runUiSafely("Owner & Moderation Panel") { promptMasterOwnerPinAndOpenPanel() }
    }
    binding.cardAdminControls.rowAdminBroadcast.setOnClickListener {
        runUiSafely("Broadcast & Leaderboard") { showQuickBroadcastOrModerationDialog() }
    }
    binding.cardAdminControls.rowAdminFeatureFlags.setOnClickListener {
        runUiSafely("Feature Controls") { showNativeFeatureControlsDialog() }
    }
    binding.cardAdminControls.rowAdminCreateDemo.setOnClickListener {
        runUiSafely("Create Demo Account") { showCreateDemoAccountDialog() }
    }
    binding.cardAdminControls.rowAdminOpenCodeKey.setOnClickListener {
        runUiSafely("OpenCode AI Settings") {
            showOpenCodeConfigSheet(this) {
                refreshAdminControlsUi()
                refreshOpenCodeUi()
            }
        }
    }
    binding.cardAdminControls.rowAdminServerBackup.setOnClickListener {
        runUiSafely("Server Backup & Restore") { showServerBackupActionsDialog() }
    }
    binding.cardAdminControls.rowAdminCacheSync.setOnClickListener {
        runUiSafely("Clear App Cache") { confirmClearLocalAppCache() }
    }
    binding.cardAdminControls.rowAdminDiagnostics.setOnClickListener {
        runUiSafely("System Diagnostics") { showSystemDiagnosticsDialog() }
    }
    refreshAdminControlsUi()
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.refreshAdminControlsUi() {
    if (!isAdminSettingsMode()) return

    val cfg = OpenCodeAiClient.getConfig(this)
    if (cfg.isReady) {
        val preset = OpenCodeProviderPreset.fromId(cfg.providerId)
        binding.cardAdminControls.tvAdminOpenCodeSub.text =
            "${preset.labelEn} · ${cfg.model} (${cfg.apiKeyMask})"
        binding.cardAdminControls.tvAdminOpenCodeBadge.text = if (cfg.preferOnline) "ACTIVE" else "READY"
    } else if (!cfg.enabled) {
        binding.cardAdminControls.tvAdminOpenCodeSub.text = "Disabled"
        binding.cardAdminControls.tvAdminOpenCodeBadge.text = "OFF"
    } else {
        binding.cardAdminControls.tvAdminOpenCodeSub.text =
            "Configure OpenCode / Gemini / OpenRouter API key"
        binding.cardAdminControls.tvAdminOpenCodeBadge.text = "SETUP"
    }

    val hasPin = FirebaseCommunityStore.hasOwnerPinConfigured(this)
    binding.cardAdminControls.tvAdminMasterBadge.text = if (hasPin) "PIN" else "OPEN"

    val variant = GitHubUpdater.detectInstalledApkVariant(this).name
    val otaTag = AppPreferences.getOtaBundleVersion(this).ifBlank { "bundled" }
    binding.cardAdminControls.tvAdminDiagSub.text =
        "v${BuildConfig.VERSION_NAME.trimStart('v', 'V')} ($variant) · OTA $otaTag"

    lifecycleScope.launch {
        val br = OfflineClassContentManager.computeStorageBreakdown(this@refreshAdminControlsUi)
        if (!isFinishing && !isDestroyed) {
            val cacheStr = OfflineClassContentManager.formatBytes(br.tempCacheBytes)
            binding.cardAdminControls.tvAdminCacheSub.text =
                "Temp cache: $cacheStr · Clear local CMS/API buffers"
        }
    }
}

private fun SettingsActivity.showQuickBroadcastOrModerationDialog() {
    val actions = arrayOf(
        "📢 Push Dashboard Announcement",
        "✕ Clear Active Broadcast Banner",
        "🛡️ Moderate Leaderboard Entries"
    )
    MaterialAlertDialogBuilder(this)
        .setTitle("📢 Broadcast & Moderation")
        .setItems(actions) { _, which ->
            when (which) {
                0 -> showQuickBroadcastComposerDialog()
                1 -> confirmClearBroadcastBanner()
                2 -> showLeaderboardModerationDialog()
            }
        }
        .setNegativeButton("Cancel", null)
        .show()
}

private fun SettingsActivity.showQuickBroadcastComposerDialog() {
    val dp = resources.displayMetrics.density
    val pad = (16 * dp).toInt()
    val container = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(pad, (8 * dp).toInt(), pad, 0)
    }
    val etTitle = EditText(this).apply {
        hint = "Announcement title (e.g., Live Mega Test 8 PM)"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        setMinHeight((48 * dp).toInt())
    }
    val etMsg = EditText(this).apply {
        hint = "Announcement message for students"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        setMinHeight((48 * dp).toInt())
    }
    container.addView(etTitle)
    container.addView(etMsg)

    MaterialAlertDialogBuilder(this)
        .setTitle("📢 Push Announcement")
        .setView(container)
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Publish") { _, _ ->
            val title = etTitle.text?.toString()?.trim().orEmpty()
            val msg = etMsg.text?.toString()?.trim().orEmpty()
            if (title.isBlank() && msg.isBlank()) {
                Toast.makeText(this, "Enter a title or message first.", Toast.LENGTH_SHORT).show()
                return@setPositiveButton
            }
            lifecycleScope.launch {
                val res = FirebaseCommunityStore.publishBroadcastNotice(
                    this@showQuickBroadcastComposerDialog,
                    title.ifBlank { "AbhyasOS Notice" },
                    msg,
                    true
                )
                Toast.makeText(
                    this@showQuickBroadcastComposerDialog,
                    if (res.isSuccess) "📢 Announcement published!" else "Failed: ${res.exceptionOrNull()?.message}",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
        .show()
}

private fun SettingsActivity.confirmClearBroadcastBanner() {
    MaterialAlertDialogBuilder(this)
        .setTitle("✕ Clear Broadcast Banner?")
        .setMessage("This removes the active announcement banner from all student dashboards.")
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Clear") { _, _ ->
            lifecycleScope.launch {
                val res = FirebaseCommunityStore.publishBroadcastNotice(
                    this@confirmClearBroadcastBanner, "", "", false
                )
                Toast.makeText(
                    this@confirmClearBroadcastBanner,
                    if (res.isSuccess) "Broadcast banner cleared." else "Failed: ${res.exceptionOrNull()?.message}",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
        .show()
}

private fun SettingsActivity.showServerBackupActionsDialog() {
    val actions = arrayOf(
        "📤 Export Server Backup",
        "📥 Import / Restore Backup JSON",
        "🧱 Open Visual Page Builder",
        "🎨 Open Theme Preview Studio"
    )
    MaterialAlertDialogBuilder(this)
        .setTitle("💾 Server Backup & Studio")
        .setItems(actions) { _, which ->
            when (which) {
                0 -> {
                    Toast.makeText(this, "Exporting server backup…", Toast.LENGTH_SHORT).show()
                    lifecycleScope.launch {
                        val res = AdminPanelManager.exportBackup(this@showServerBackupActionsDialog)
                        Toast.makeText(
                            this@showServerBackupActionsDialog,
                            if (res.isSuccess) {
                                "✓ Server backup exported (${res.getOrNull()?.length ?: 0} bytes)"
                            } else {
                                "Export failed: ${res.exceptionOrNull()?.message}"
                            },
                            Toast.LENGTH_LONG
                        ).show()
                    }
                }
                1 -> {
                    MaterialAlertDialogBuilder(this)
                        .setTitle("📥 Import Server Backup?")
                        .setMessage("Choose a backup JSON file. Settings, roles, teams, reports, layout, theme, and CMS notes will be restored on the server.")
                        .setNegativeButton("Cancel", null)
                        .setPositiveButton("Choose File") { _, _ ->
                            backupServerRestoreLauncher.launch(arrayOf("application/json", "text/json", "text/plain"))
                        }
                        .show()
                }
                2 -> startActivity(Intent(this, BuilderActivity::class.java))
                3 -> startActivity(Intent(this, ThemePreviewActivity::class.java))
            }
        }
        .setNegativeButton("Close", null)
        .show()
}

private fun SettingsActivity.confirmClearLocalAppCache() {
    MaterialAlertDialogBuilder(this)
        .setTitle("🧹 Clear Local App Cache?")
        .setMessage("Clears temporary HTTP/WebView caches and local chapter memory buffers without signing you out.")
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Clear Cache") { _, _ ->
            lifecycleScope.launch {
                val freed = OfflineClassContentManager.clearTemporaryCacheOnly(this@confirmClearLocalAppCache)
                NotesRepository(this@confirmClearLocalAppCache).clearCache()
                refreshAdminControlsUi()
                Toast.makeText(
                    this@confirmClearLocalAppCache,
                    "Cleared ${OfflineClassContentManager.formatBytes(freed)} temporary cache.",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
        .show()
}

@SuppressLint("SetTextI18n")
private fun SettingsActivity.showSystemDiagnosticsDialog() {
    val user = GoogleSignInManager.currentUser(this)
    val role = GoogleSignInManager.getResolvedUserRole(this)
    val variant = GitHubUpdater.detectInstalledApkVariant(this).name
    val otaTag = AppPreferences.getOtaBundleVersion(this).ifBlank { "bundled" }
    val version = "${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE})"
    val summary = buildString {
        appendLine("App: Book Peak / AbhyasOS $version")
        appendLine("APK Package Split: $variant")
        appendLine("OTA Bundle: $otaTag")
        appendLine("Account: ${user?.email?.ifBlank { user.displayName } ?: "Signed Out"}")
        appendLine("UID: ${user?.uid ?: "-"}")
        appendLine("Resolved Role: $role")
        appendLine("Device: ${Build.MANUFACTURER} ${Build.MODEL} (Android ${Build.VERSION.RELEASE} / API ${Build.VERSION.SDK_INT})")
        append("ABIs: ${Build.SUPPORTED_ABIS.joinToString(", ")}")
    }
    MaterialAlertDialogBuilder(this)
        .setTitle("🩺 System & Build Diagnostics")
        .setMessage(summary)
        .setNeutralButton("Copy") { _, _ ->
            val cb = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
            cb?.setPrimaryClip(ClipData.newPlainText("AbhyasOS Diagnostics", summary))
            Toast.makeText(this, "Diagnostics copied to clipboard.", Toast.LENGTH_SHORT).show()
        }
        .setPositiveButton("Done", null)
        .show()
}

@SuppressLint("SetTextI18n")
private fun SettingsActivity.showCreateDemoAccountDialog() {
    val dp = resources.displayMetrics.density
    val pad = (16 * dp).toInt()
    val scroll = android.widget.ScrollView(this)
    val root = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(pad, (10 * dp).toInt(), pad, 0)
    }
    scroll.addView(root)

    val randCode = (1000..9999).random()
    val etName = EditText(this).apply {
        hint = "Full Name *"
        setText("Demo Student $randCode")
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        setMinHeight((48 * dp).toInt())
    }
    val etEmail = EditText(this).apply {
        hint = "Demo Email *"
        setText("demo.student.$randCode@abhyasos.in")
        inputType = android.text.InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        setMinHeight((48 * dp).toInt())
    }
    val etPass = EditText(this).apply {
        hint = "Password (min 8 chars) *"
        setText("Demo@1234")
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        setMinHeight((48 * dp).toInt())
    }

    val roles = listOf("student", "topper", "tutor", "mentor", "tester")
    val spRole = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(this@showCreateDemoAccountDialog, android.R.layout.simple_spinner_dropdown_item, roles)
    }
    val classes = listOf("12", "11", "10", "9", "8", "7", "6")
    val spClass = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(this@showCreateDemoAccountDialog, android.R.layout.simple_spinner_dropdown_item, classes.map { "Class $it" })
    }
    val boards = listOf("BSEB", "CBSE", "ICSE", "State Board")
    val spBoard = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(this@showCreateDemoAccountDialog, android.R.layout.simple_spinner_dropdown_item, boards)
    }
    val mediums = listOf("English (en)" to "en", "Hindi (hi)" to "hi")
    val spMedium = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(this@showCreateDemoAccountDialog, android.R.layout.simple_spinner_dropdown_item, mediums.map { it.first })
    }

    fun lbl(text: String) = android.widget.TextView(this).apply {
        this.text = text
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setPadding(0, (8 * dp).toInt(), 0, (2 * dp).toInt())
    }

    root.addView(lbl("Display Name *"))
    root.addView(etName)
    root.addView(lbl("Email *"))
    root.addView(etEmail)
    root.addView(lbl("Password (6–128 chars) *"))
    root.addView(etPass)
    root.addView(lbl("Account Role"))
    root.addView(spRole)
    root.addView(lbl("Class"))
    root.addView(spClass)
    root.addView(lbl("Board"))
    root.addView(spBoard)
    root.addView(lbl("Study Medium"))
    root.addView(spMedium)

    MaterialAlertDialogBuilder(this)
        .setTitle("🎭 Create Demo Account")
        .setView(scroll)
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Create Account") { _, _ ->
            val name = etName.text?.toString()?.trim().orEmpty()
            val email = etEmail.text?.toString()?.trim().orEmpty()
            val pass = etPass.text?.toString().orEmpty()
            val role = roles.getOrElse(spRole.selectedItemPosition) { "student" }
            val cls = classes.getOrElse(spClass.selectedItemPosition) { "12" }
            val brd = boards.getOrElse(spBoard.selectedItemPosition) { "BSEB" }
            val med = mediums.getOrElse(spMedium.selectedItemPosition) { mediums.first() }.second

            Toast.makeText(this, "Creating demo account…", Toast.LENGTH_SHORT).show()
            lifecycleScope.launch {
                val res = AdminPanelManager.createDemoAccount(
                    context = this@showCreateDemoAccountDialog,
                    name = name,
                    email = email,
                    password = pass,
                    role = role,
                    classLevel = cls,
                    board = brd,
                    medium = med
                )
                if (res.isSuccess) {
                    val out = res.getOrNull() ?: return@launch
                    val creds = buildString {
                        appendLine("Demo Account Created!")
                        appendLine("Name: ${out.optString("name")}")
                        appendLine("Email: ${out.optString("email")}")
                        appendLine("Password: ${out.optString("password")}")
                        appendLine("Role: ${out.optString("role")} · Class ${out.optString("classLevel")} (${out.optString("board")})")
                        append("UID: ${out.optString("uid")}")
                    }
                    MaterialAlertDialogBuilder(this@showCreateDemoAccountDialog)
                        .setTitle("✓ Demo Account Ready")
                        .setMessage(creds)
                        .setNeutralButton("Copy Login") { _, _ ->
                            val cb = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                            cb?.setPrimaryClip(
                                ClipData.newPlainText(
                                    "AbhyasOS Demo Credentials",
                                    "${out.optString("email")}\n${out.optString("password")}"
                                )
                            )
                            Toast.makeText(this@showCreateDemoAccountDialog, "Credentials copied!", Toast.LENGTH_SHORT).show()
                        }
                        .setPositiveButton("Done", null)
                        .show()
                } else {
                    Toast.makeText(
                        this@showCreateDemoAccountDialog,
                        "Failed: ${res.exceptionOrNull()?.message ?: "unknown error"}",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }
        .show()
}
