package com.bseb.revisionnotes

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.res.ColorStateList
import android.graphics.Color
import android.net.Uri
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.text.InputType
import android.util.Log
import android.view.View
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.OutputStreamWriter
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

internal fun SettingsActivity.setupOfflineAiModelCard() {
    val hostActivity = this
    val aiTutorAllowed = AppPreferences.isFeatureEnabledCached(this, "ai_tutor")
    val aiModelDlAllowed = AppPreferences.isFeatureEnabledCached(this, "ai_model_download")
    val focusAllowed = AppPreferences.isFeatureEnabledCached(this, "focus_shield")
    binding.cardOfflineAiModel.root.visibility = if (aiTutorAllowed || aiModelDlAllowed) View.VISIBLE else View.GONE
    binding.cardOfflineAiModel.switchFloatingAiBubble.visibility = if (aiTutorAllowed) View.VISIBLE else View.GONE
    binding.cardOfflineAiModel.btnLaunchFloatingTutor.visibility = if (aiTutorAllowed) View.VISIBLE else View.GONE
    binding.cardOfflineAiModel.aiTierToggleGroup.visibility = if (aiModelDlAllowed) View.VISIBLE else View.GONE
    binding.cardOfflineAiModel.btnDownloadAiModel.visibility = if (aiModelDlAllowed) View.VISIBLE else View.GONE
    binding.cardOfflineAiModel.btnRemoveAiModel.visibility = if (aiModelDlAllowed) View.VISIBLE else View.GONE
    binding.cardFocusShield.root.visibility = if (focusAllowed) View.VISIBLE else View.GONE
    syncFloatingAiSwitchUi()
    syncAiTierToggleUi()
    refreshOfflineAiModelUi()

    binding.cardOfflineAiModel.aiTierToggleGroup.addOnButtonCheckedListener { _, checkedId, isChecked ->
        if (!isChecked || isUpdatingToggleUi) return@addOnButtonCheckedListener
        val tier = if (checkedId == R.id.btnAiTierStandard) AiModelTier.STANDARD else AiModelTier.LITE
        OfflineAiTutorEngine.setSelectedTier(this, tier)
        applyMediumLocalization()
        applyCurrentThemePalette()
    }

    binding.cardOfflineAiModel.switchFloatingAiBubble.setOnCheckedChangeListener { _, isChecked ->
        if (isUpdatingToggleUi) return@setOnCheckedChangeListener
        runUiSafely("Toggle Floating AI Tutor Bubble") {
            val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
            if (isChecked) {
                if (!Settings.canDrawOverlays(this)) {
                    Toast.makeText(
                        this,
                        if (isEn) "Allow 'Display over other apps' to activate the Floating AI Bubble."
                        else "Floating AI बबल चालू करने के लिए 'Display over other apps' अनुमति दें।",
                        Toast.LENGTH_LONG
                    ).show()
                    val permIntent = Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                    overlayPermissionLauncher.launch(permIntent)
                } else {
                    AppPreferences.setFloatingAiBubbleEnabled(this, true)
                    FloatingAiTutorService.start(this)
                    Toast.makeText(
                        this,
                        if (isEn) "🤖 Floating AI Tutor Bubble enabled!" else "🤖 फ्लोटिंग AI ट्यूटर बबल चालू हो गया!",
                        Toast.LENGTH_SHORT
                    ).show()
                    refreshOfflineAiModelUi()
                }
            } else {
                AppPreferences.setFloatingAiBubbleEnabled(this, false)
                FloatingAiTutorService.stop(this)
                Toast.makeText(
                    this,
                    if (isEn) "Floating AI Tutor Bubble disabled." else "फ्लोटिंग AI ट्यूटर बबल बंद किया गया।",
                    Toast.LENGTH_SHORT
                ).show()
                refreshOfflineAiModelUi()
            }
        }
    }

    binding.cardOfflineAiModel.btnDownloadAiModel.setOnClickListener {
        runUiSafely("Manage offline AI tutor model") {
            val snap = OfflineAiTutorEngine.getStatus(this)
            when (snap.state) {
                AiModelState.DOWNLOADING -> {
                    OfflineAiTutorEngine.pauseDownload()
                    refreshOfflineAiModelUi()
                }
                AiModelState.SMALL_MODEL_ACTIVE -> {
                    Toast.makeText(
                        this,
                        "Small AI Model is already active in filesDir/ai_models/.",
                        Toast.LENGTH_SHORT
                    ).show()
                }
                AiModelState.RULE_BASED_ACTIVE, AiModelState.PAUSED -> {
                    startOfflineAiModelDownload()
                }
            }
        }
    }

    binding.cardOfflineAiModel.btnRemoveAiModel.setOnClickListener {
        runUiSafely("Remove offline AI model") {
            val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
            val snap = OfflineAiTutorEngine.getStatus(this)
            val freedMb = if (snap.downloadedBytes > 0L) {
                (snap.downloadedBytes / (1024L * 1024L)).coerceAtLeast(1L)
            } else {
                snap.approxMb.toLong()
            }
            val tierName = if (snap.modelTier == "standard") "Standard" else "Lite"
            MaterialAlertDialogBuilder(this)
                .setTitle(if (isEn) "Remove $tierName AI Model?" else "$tierName AI मॉडल हटाएँ?")
                .setMessage(
                    if (isEn) "This frees ~$freedMb MB ($tierName AI) from filesDir/ai_models/. The instant offline NCERT Rule-Based Tutor stays active."
                    else "यह filesDir/ai_models/ से ~$freedMb MB ($tierName AI) स्पेस खाली करेगा। तुरंत काम करने वाला ऑफ़लाइन NCERT Rule-Based Tutor सक्रिय रहेगा।"
                )
                .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
                .setPositiveButton(if (isEn) "Remove" else "हटाएँ") { _, _ ->
                    lifecycleScope.launch {
                        withContext(Dispatchers.IO) { OfflineAiTutorEngine.removeModel(hostActivity) }
                        refreshOfflineAiModelUi()
                        updateStorageUsage()
                        FloatingAiTutorService.refreshThemeIfRunning(hostActivity)
                        Toast.makeText(
                            hostActivity,
                            if (isEn) "Model removed · Rule-Based Tutor Active" else "मॉडल हटाया गया · Rule-Based Tutor सक्रिय",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
                .show()
        }
    }

    binding.cardOfflineAiModel.btnLaunchFloatingTutor.setOnClickListener {
        runUiSafely("Launch Floating AI Explainer") {
            val targetState = !FloatingAiTutorService.isRunning
            binding.cardOfflineAiModel.switchFloatingAiBubble.isChecked = targetState
        }
    }
}


internal fun SettingsActivity.syncFloatingAiSwitchUi() {
    isUpdatingToggleUi = true
    binding.cardOfflineAiModel.switchFloatingAiBubble.isChecked =
        AppPreferences.isFloatingAiBubbleEnabled(this) || FloatingAiTutorService.isRunning
    isUpdatingToggleUi = false
}


internal fun SettingsActivity.syncAiTierToggleUi() {
    isUpdatingToggleUi = true
    val tier = OfflineAiTutorEngine.getSelectedTier(this)
    binding.cardOfflineAiModel.aiTierToggleGroup.check(
        if (tier == AiModelTier.STANDARD) R.id.btnAiTierStandard else R.id.btnAiTierLite
    )
    isUpdatingToggleUi = false
}


internal fun SettingsActivity.setupFocusShieldAndWidgetCard() {
    refreshFocusShieldUi()

    binding.cardFocusShield.switchFocusShieldMaster.setOnCheckedChangeListener { _, checked ->
        if (isUpdatingToggleUi) return@setOnCheckedChangeListener
        AppPreferences.setFocusShieldEnabled(this, checked)
        refreshFocusShieldUi()
        if (checked) {
            Toast.makeText(
                this,
                "Now turn ON your phone's native Focus Mode / DND to pause distracting apps.",
                Toast.LENGTH_LONG
            ).show()
        }
    }
    binding.cardFocusShield.switchBlockInstaReels.setOnCheckedChangeListener { _, checked ->
        if (isUpdatingToggleUi) return@setOnCheckedChangeListener
        AppPreferences.setBlockInstaReelsEnabled(this, checked)
    }
    binding.cardFocusShield.switchBlockYtShorts.setOnCheckedChangeListener { _, checked ->
        if (isUpdatingToggleUi) return@setOnCheckedChangeListener
        AppPreferences.setBlockYtShortsEnabled(this, checked)
    }
    binding.cardFocusShield.switchBlockYtEntertainment.setOnCheckedChangeListener { _, checked ->
        if (isUpdatingToggleUi) return@setOnCheckedChangeListener
        AppPreferences.setBlockYtEntertainmentEnabled(this, checked)
    }
    binding.cardFocusShield.switchFocusShieldAutoTimer.setOnCheckedChangeListener { _, checked ->
        if (isUpdatingToggleUi) return@setOnCheckedChangeListener
        AppPreferences.setFocusShieldAutoTimerEnabled(this, checked)
    }
    binding.cardFocusShield.btnManageFocusShieldPin.setOnClickListener {
        runUiSafely("Manage Focus Shield PIN") { showFocusShieldPinDialog() }
    }
    binding.cardFocusShield.btnToggleUninstallGuard.setOnClickListener {
        runUiSafely("Manage Uninstall Guard") { handleUninstallGuardAction() }
    }
    binding.cardFocusShield.btnEnableFocusShieldAccessibility.setOnClickListener {
        runUiSafely("Open Phone Focus Settings") {
            val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
            Toast.makeText(
                this,
                if (isEn) "Turn ON Focus Mode / Do-Not-Disturb to pause distracting apps natively."
                else "भटकाव ऐप्स रोकने के लिए Focus Mode / DND चालू करें।",
                Toast.LENGTH_LONG
            ).show()
            val wellbeingIntent =
                packageManager.getLaunchIntentForPackage("com.google.android.apps.wellbeing")
            if (wellbeingIntent != null) {
                startActivity(wellbeingIntent)
            } else {
                startActivity(android.content.Intent(android.provider.Settings.ACTION_SOUND_SETTINGS))
            }
        }
    }
    binding.cardFocusShield.btnPinCountdownWidgetSettings.setOnClickListener {
        runUiSafely("Pin Countdown Widget") {
            val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
            val pinned = ExamCountdownWidgetProvider.requestPinWidget(this)
            if (pinned) {
                Toast.makeText(
                    this,
                    if (isEn) "📌 Confirm on your Home Screen to place the AbhyasOS Widget!"
                    else "📌 विजेट जोड़ने के लिए होम स्क्रीन पर पुष्टि करें!",
                    Toast.LENGTH_LONG
                ).show()
            } else {
                MaterialAlertDialogBuilder(this)
                    .setTitle(if (isEn) "Add Countdown Widget" else "काउंटडाउन विजेट जोड़ें")
                    .setMessage(
                        if (isEn) "Long-press an empty space on your Home Screen → tap 'Widgets' → select 'AbhyasOS' → drag 'AbhyasOS Exam Countdown' onto your screen."
                        else "होम स्क्रीन पर खाली जगह को देर तक दबाएँ → 'Widgets' चुनें → 'AbhyasOS' से 'AbhyasOS Exam Countdown' रखें।"
                    )
                    .setPositiveButton("OK", null)
                    .show()
            }
        }
    }
}


internal fun SettingsActivity.refreshFocusShieldUi() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val focusObj = runCatching {
        JSONObject(DigitalWellbeingAnalyzer.buildPhoneFocusStateJson(this))
    }.getOrNull()
    val usageAccessGranted = runCatching {
        DigitalWellbeingAnalyzer.hasUsageAccess(this)
    }.getOrDefault(false)
    val nativeFocusActive = focusObj?.optBoolean("nativeFocusActive", false) ?: false
    val wellbeingInstalled = focusObj?.optBoolean("wellbeingInstalled", false) ?: false
    val shieldOn = AppPreferences.isFocusShieldEnabled(this)
    val blockedCount = AppPreferences.getFocusShieldBlockedCount(this)

    isUpdatingToggleUi = true
    binding.cardFocusShield.switchFocusShieldMaster.isChecked = shieldOn
    binding.cardFocusShield.switchBlockInstaReels.isChecked = AppPreferences.isBlockInstaReelsEnabled(this)
    binding.cardFocusShield.switchBlockYtShorts.isChecked = AppPreferences.isBlockYtShortsEnabled(this)
    binding.cardFocusShield.switchBlockYtEntertainment.isChecked = AppPreferences.isBlockYtEntertainmentEnabled(this)
    binding.cardFocusShield.switchFocusShieldAutoTimer.isChecked = AppPreferences.isFocusShieldAutoTimerEnabled(this)
    isUpdatingToggleUi = false

    binding.cardFocusShield.tvFocusShieldStatus.text = when {
        nativeFocusActive && shieldOn ->
            if (isEn) "FOCUS ON · $blockedCount blocked" else "फ़ोकस चालू · $blockedCount ब्लॉक"
        shieldOn ->
            if (isEn) "SHIELD ON · $blockedCount blocked" else "शील्ड चालू · $blockedCount ब्लॉक"
        nativeFocusActive ->
            if (isEn) "PHONE FOCUS ON" else "फ़ोन फ़ोकस चालू"
        usageAccessGranted ->
            if (isEn) "READY" else "तैयार"
        else ->
            if (isEn) "FOCUS OFF" else "फ़ोकस बंद"
    }

    val focusSummary = if (isEn) {
        "Phone Focus: ${if (nativeFocusActive) "ON" else "OFF"} · Usage Access: ${if (usageAccessGranted) "Granted" else "Not granted"}"
    } else {
        "फ़ोन फ़ोकस: ${if (nativeFocusActive) "चालू" else "बंद"} · Usage Access: ${if (usageAccessGranted) "अनुमति प्राप्त" else "अनुमति नहीं"}"
    }
    val baseDesc = if (isEn) {
        "Blocks Instagram Reels, YouTube Shorts & entertainment while keeping regular YouTube study videos open."
    } else {
        "पढ़ाई के वीडियो खुले रखते हुए Instagram Reels, YouTube Shorts व मनोरंजन ब्लॉक करता है।"
    }
    binding.cardFocusShield.tvFocusShieldDesc.text = "$focusSummary\n$baseDesc"

    binding.cardFocusShield.btnEnableFocusShieldAccessibility.text = when {
        nativeFocusActive ->
            if (isEn) "⚙️ Phone Focus Active · Open Settings" else "⚙️ Phone Focus सक्रिय · सेटिंग्स खोलें"
        wellbeingInstalled ->
            if (isEn) "⚙️ Open Digital Wellbeing / Focus Mode" else "⚙️ Digital Wellbeing / Focus Mode खोलें"
        else ->
            if (isEn) "⚙️ Open Phone Focus / DND Settings" else "⚙️ Phone Focus / DND सेटिंग्स खोलें"
    }

    val hasPin = AppPreferences.hasFocusShieldPin(this)
    binding.cardFocusShield.tvFocusShieldPinStatus.text = if (hasPin) {
        if (isEn) "Study Unlock PIN: Custom PIN Set" else "स्टडी अनलॉक PIN: कस्टम PIN सेट है"
    } else {
        if (isEn) "Study Unlock PIN: Default (2027)" else "स्टडी अनलॉक PIN: डिफ़ॉल्ट (2027)"
    }
    binding.cardFocusShield.btnManageFocusShieldPin.text = if (hasPin) {
        if (isEn) "🔑 Change / Clear Study Unlock PIN" else "🔑 स्टडी अनलॉक PIN बदलें / हटाएँ"
    } else {
        if (isEn) "🔑 Set Study Unlock PIN" else "🔑 स्टडी अनलॉक PIN सेट करें"
    }

    val guardActive = isUninstallProtectionActiveLocal()
    binding.cardFocusShield.tvUninstallGuardStatus.text = if (guardActive) {
        if (isEn) "Uninstall Guard: Active (Device Admin ON)" else "अनइंस्टॉल गार्ड: सक्रिय (Device Admin ON)"
    } else {
        if (isEn) "Uninstall Guard: Inactive" else "अनइंस्टॉल गार्ड: निष्क्रिय"
    }
    binding.cardFocusShield.btnToggleUninstallGuard.text = if (guardActive) {
        if (isEn) "🔓 Request Approval / Disable Guard" else "🔓 एडमिन स्वीकृति से गार्ड हटाएँ"
    } else {
        if (isEn) "🛡️ Enable Uninstall Guard (Device Admin)" else "🛡️ अनइंस्टॉल गार्ड चालू करें (Device Admin)"
    }
}

private fun SettingsActivity.showFocusShieldPinDialog() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val hasPin = AppPreferences.hasFocusShieldPin(this)
    val pad = (16 * resources.displayMetrics.density).toInt()
    val container = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(pad, pad / 2, pad, pad / 2)
    }
    val currentInput = if (hasPin) {
        EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            hint = if (isEn) "Current PIN (or 2027)" else "वर्तमान PIN दर्ज करें"
        }.also { container.addView(it) }
    } else null

    val newInput = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        hint = if (isEn) "New PIN (4–12 characters)" else "नया PIN (4–12 अक्षर/अंक)"
    }
    container.addView(newInput)

    val builder = MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Focus Shield Study Unlock PIN" else "Focus Shield स्टडी अनलॉक PIN")
        .setMessage(
            if (hasPin) {
                if (isEn) "Verify your current PIN to set a new one or clear back to default."
                else "नया PIN सेट करने या डिफ़ॉल्ट पर रीसेट करने के लिए वर्तमान PIN सत्यापित करें।"
            } else {
                if (isEn) "Set a 4–12 character Study Unlock PIN to protect Focus Shield overrides."
                else "Focus Shield बदलने से रोकने के लिए 4–12 अक्षरों का PIN सेट करें।"
            }
        )
        .setView(container)
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .setPositiveButton(if (isEn) "Save PIN" else "PIN सहेजें") { _, _ ->
            if (hasPin && !AppPreferences.verifyFocusShieldPin(this, currentInput?.text?.toString())) {
                Toast.makeText(
                    this,
                    if (isEn) "Current PIN is incorrect." else "वर्तमान PIN गलत है।",
                    Toast.LENGTH_SHORT
                ).show()
                return@setPositiveButton
            }
            val ok = AppPreferences.setFocusShieldPin(this, newInput.text?.toString())
            if (ok) {
                refreshFocusShieldUi()
                Toast.makeText(
                    this,
                    if (isEn) "Study Unlock PIN updated." else "स्टडी अनलॉक PIN अपडेट हो गया।",
                    Toast.LENGTH_SHORT
                ).show()
            } else {
                Toast.makeText(
                    this,
                    if (isEn) "Enter a 4–12 character PIN." else "कृपया 4–12 अक्षरों का PIN दर्ज करें।",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    if (hasPin) {
        builder.setNeutralButton(if (isEn) "Clear PIN" else "PIN हटाएँ") { _, _ ->
            if (!AppPreferences.verifyFocusShieldPin(this, currentInput?.text?.toString())) {
                Toast.makeText(
                    this,
                    if (isEn) "Current PIN is incorrect." else "वर्तमान PIN गलत है।",
                    Toast.LENGTH_SHORT
                ).show()
                return@setNeutralButton
            }
            AppPreferences.prefs(this).edit()
                .remove(AppPreferences.KEY_FOCUS_SHIELD_PIN_HASH)
                .remove(AppPreferences.KEY_FOCUS_SHIELD_PIN_SALT)
                .apply()
            refreshFocusShieldUi()
            Toast.makeText(
                this,
                if (isEn) "Custom PIN cleared (default 2027 active)." else "कस्टम PIN हटाया गया (डिफ़ॉल्ट 2027 सक्रिय)।",
                Toast.LENGTH_SHORT
            ).show()
        }
    }
    builder.show()
}

private fun SettingsActivity.uninstallAdminComponent(): ComponentName =
    ComponentName(this, AbhyasDeviceAdminReceiver::class.java)

private fun SettingsActivity.uninstallDevicePolicyManager(): DevicePolicyManager =
    getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager

private fun SettingsActivity.isUninstallProtectionActiveLocal(): Boolean = try {
    uninstallDevicePolicyManager().isAdminActive(uninstallAdminComponent())
} catch (_: Exception) {
    false
}

private fun SettingsActivity.uninstallGuardEncryptedPrefs(): SharedPreferences? =
    com.bseb.revisionnotes.EncryptedAuthPrefs.openEncryptedPrefsSafely(this, "abhyasos_uninstall_guard")

private fun uninstallSha256Hex(text: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(text.toByteArray(Charsets.UTF_8))
    return digest.joinToString("") { "%02x".format(it) }
}

private fun uninstallApprovalCodeFor(uid: String, date: Date): String {
    val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("UTC")
    }
    val hex = uninstallSha256Hex("abhyasos-deviceadmin-v1:" + uid.trim() + ":" + fmt.format(date))
    val numeric = hex.substring(0, 8).toLong(16) % 1_000_000L
    return String.format(Locale.US, "%06d", numeric)
}

private fun SettingsActivity.handleUninstallGuardAction() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val dpm = uninstallDevicePolicyManager()
    val component = uninstallAdminComponent()
    if (isUninstallProtectionActiveLocal()) {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            hint = if (isEn) "Admin/Parent PIN or 6-digit Approval Code" else "एडमिन/पैरेंट PIN या 6-अंकीय अप्रूवल कोड"
        }
        MaterialAlertDialogBuilder(this)
            .setTitle(if (isEn) "Disable Uninstall Guard" else "अनइंस्टॉल गार्ड हटाएँ")
            .setMessage(
                if (isEn) "Enter the Admin/Parent Approval PIN or Owner approval code to deactivate Device Admin."
                else "Device Admin हटाने के लिए एडमिन/पैरेंट अप्रूवल PIN या ओनर कोड दर्ज करें।"
            )
            .setView(input)
            .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
            .setPositiveButton(if (isEn) "Verify & Disable" else "सत्यापित करें") { _, _ ->
                val entered = input.text?.toString()?.trim().orEmpty()
                if (entered.isEmpty()) {
                    Toast.makeText(this, if (isEn) "Enter approval PIN or code." else "PIN या कोड दर्ज करें।", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                val prefs = uninstallGuardEncryptedPrefs()
                val nowMs = System.currentTimeMillis()
                val lockoutUntilMs = prefs?.getLong("lockout_until_ms", 0L) ?: 0L
                if (lockoutUntilMs > nowMs) {
                    Toast.makeText(
                        this,
                        if (isEn) "Too many failed attempts. Try again later." else "बहुत अधिक गलत प्रयास। कृपया बाद में प्रयास करें।",
                        Toast.LENGTH_LONG
                    ).show()
                    return@setPositiveButton
                }
                val storedHash = prefs?.getString("admin_pin_hash", "").orEmpty()
                val enteredHash = uninstallSha256Hex("pin:abhyasos-deviceadmin-v1:$entered")
                val pinOk = storedHash.isNotBlank() && MessageDigest.isEqual(
                    storedHash.toByteArray(Charsets.UTF_8),
                    enteredHash.toByteArray(Charsets.UTF_8)
                )
                val serverCode = prefs?.getString("server_approval_code", "").orEmpty()
                val serverCodeOk = serverCode.isNotBlank() && MessageDigest.isEqual(
                    serverCode.toByteArray(Charsets.UTF_8),
                    entered.toByteArray(Charsets.UTF_8)
                )
                val uid = prefs?.getString("approval_uid", "").orEmpty()
                var codeOk = false
                if (!pinOk && !serverCodeOk && uid.isNotBlank()) {
                    for (dayOffset in listOf(0L, -86_400_000L)) {
                        if (entered == uninstallApprovalCodeFor(uid, Date(nowMs + dayOffset))) {
                            codeOk = true
                        }
                    }
                }
                if (!pinOk && !serverCodeOk && !codeOk) {
                    if (prefs != null) {
                        val nextAttempts = prefs.getInt("failed_attempts", 0) + 1
                        val editor = prefs.edit().putInt("failed_attempts", nextAttempts)
                        if (nextAttempts >= 5) {
                            editor.putLong("lockout_until_ms", nowMs + 15L * 60L * 1000L)
                                .putInt("failed_attempts", 0)
                        }
                        editor.apply()
                    }
                    Toast.makeText(
                        this,
                        if (isEn) "Invalid Admin PIN or approval code." else "गलत एडमिन PIN या अप्रूवल कोड।",
                        Toast.LENGTH_LONG
                    ).show()
                    return@setPositiveButton
                }
                prefs?.edit()?.remove("failed_attempts")?.remove("lockout_until_ms")?.apply()
                runCatching { dpm.removeActiveAdmin(component) }
                refreshFocusShieldUi()
                Toast.makeText(
                    this,
                    if (isEn) "Uninstall Guard disabled." else "अनइंस्टॉल गार्ड बंद किया गया।",
                    Toast.LENGTH_SHORT
                ).show()
            }
            .show()
    } else {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            hint = if (isEn) "Set Admin/Parent PIN (min 4 chars)" else "एडमिन/पैरेंट PIN सेट करें (कम से कम 4 अक्षर)"
        }
        MaterialAlertDialogBuilder(this)
            .setTitle(if (isEn) "Enable Uninstall Guard" else "अनइंस्टॉल गार्ड चालू करें")
            .setMessage(
                if (isEn) "Protects AbhyasOS from accidental uninstall. Set an Admin/Parent PIN required before removing Device Admin."
                else "गलती से ऐप अनइंस्टॉल होने से बचाता है। Device Admin हटाने के लिए जरूरी एडमिन/पैरेंट PIN सेट करें।"
            )
            .setView(input)
            .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
            .setPositiveButton(if (isEn) "Continue" else "आगे बढ़ें") { _, _ ->
                val rawPin = input.text?.toString()?.trim().orEmpty()
                if (rawPin.length < 4) {
                    Toast.makeText(
                        this,
                        if (isEn) "PIN must be at least 4 characters." else "PIN कम से कम 4 अक्षरों का होना चाहिए।",
                        Toast.LENGTH_SHORT
                    ).show()
                    return@setPositiveButton
                }
                val pinHash = uninstallSha256Hex("pin:abhyasos-deviceadmin-v1:$rawPin")
                val approvalUid = GoogleSignInManager.currentUser(this)?.uid.orEmpty()
                uninstallGuardEncryptedPrefs()?.edit()
                    ?.putString("admin_pin_hash", pinHash)
                    ?.putString("approval_uid", approvalUid)
                    ?.apply()
                val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
                    putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, component)
                    putExtra(
                        DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                        "AbhyasOS uninstall protection: app uninstall karne ke liye Admin/Parent Approval PIN ya Owner approval code lagega."
                    )
                }
                runCatching { startActivity(intent) }.onFailure {
                    Toast.makeText(
                        this,
                        if (isEn) "Device Admin screen unavailable on this device." else "इस डिवाइस पर Device Admin उपलब्ध नहीं है।",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
            .show()
    }
}


internal fun SettingsActivity.startOfflineAiModelDownload() {
    val hostActivity = this
    refreshOfflineAiModelUi()
    val chosenTier = OfflineAiTutorEngine.getSelectedTier(this)
    lifecycleScope.launch {
        val result = OfflineAiTutorEngine.startOrResumeDownload(hostActivity, chosenTier) { snap ->
            runOnUiThread {
                if (!isFinishing && !isDestroyed) {
                    applyOfflineAiModelSnapshot(snap)
                }
            }
        }
        if (!isFinishing && !isDestroyed) {
            refreshOfflineAiModelUi()
            updateStorageUsage()
            FloatingAiTutorService.refreshThemeIfRunning(hostActivity)
            result.onFailure { err ->
                Toast.makeText(
                    hostActivity,
                    "Model download paused/failed: ${err.localizedMessage ?: "Check internet connection"}. Rule-Based Tutor stays active.",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
    }
}


internal fun SettingsActivity.refreshOfflineAiModelUi() {
    applyOfflineAiModelSnapshot(OfflineAiTutorEngine.getStatus(this))
}


internal fun SettingsActivity.applyOfflineAiModelSnapshot(snap: AiModelStatusSnapshot) {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val mb = snap.approxMb
    binding.cardOfflineAiModel.tvAiModelStatusBadge.text = snap.statusLabel
    when (snap.state) {
        AiModelState.RULE_BASED_ACTIVE -> {
            binding.cardOfflineAiModel.progressAiModel.visibility = View.GONE
            binding.cardOfflineAiModel.btnDownloadAiModel.isEnabled = true
            binding.cardOfflineAiModel.btnDownloadAiModel.text = if (snap.modelTier == "standard") {
                if (isEn) "⬇️ Download Standard AI (~${mb} MB)" else "⬇️ स्टैंडर्ड AI डाउनलोड करें (~${mb} MB)"
            } else {
                if (isEn) "⚡ Download Ultra-Fast Lite AI (~${mb} MB)" else "⚡ अल्ट्रा-फ़ास्ट लाइट AI डाउनलोड करें (~${mb} MB)"
            }
            binding.cardOfflineAiModel.btnRemoveAiModel.visibility = View.GONE
        }
        AiModelState.DOWNLOADING -> {
            binding.cardOfflineAiModel.progressAiModel.visibility = View.VISIBLE
            binding.cardOfflineAiModel.progressAiModel.isIndeterminate = snap.progressPercent <= 0
            binding.cardOfflineAiModel.progressAiModel.progress = snap.progressPercent
            binding.cardOfflineAiModel.btnDownloadAiModel.isEnabled = true
            binding.cardOfflineAiModel.btnDownloadAiModel.text =
                if (isEn) "⏸ Pause (${snap.progressPercent}%)" else "⏸ रोकें (${snap.progressPercent}%)"
            binding.cardOfflineAiModel.btnRemoveAiModel.visibility = View.VISIBLE
        }
        AiModelState.PAUSED -> {
            binding.cardOfflineAiModel.progressAiModel.visibility = View.VISIBLE
            binding.cardOfflineAiModel.progressAiModel.isIndeterminate = false
            binding.cardOfflineAiModel.progressAiModel.progress = snap.progressPercent
            binding.cardOfflineAiModel.btnDownloadAiModel.isEnabled = true
            binding.cardOfflineAiModel.btnDownloadAiModel.text =
                if (isEn) "▶ Resume Download (${snap.progressPercent}%)" else "▶ फिर से शुरू करें (${snap.progressPercent}%)"
            binding.cardOfflineAiModel.btnRemoveAiModel.visibility = View.VISIBLE
        }
        AiModelState.SMALL_MODEL_ACTIVE -> {
            binding.cardOfflineAiModel.progressAiModel.visibility = View.GONE
            binding.cardOfflineAiModel.btnDownloadAiModel.isEnabled = true
            binding.cardOfflineAiModel.btnDownloadAiModel.text =
                if (isEn) "✓ Ready · ${snap.modelTier.uppercase()} Offline Active" else "✓ तैयार · ${snap.modelTier.uppercase()} ऑफ़लाइन सक्रिय"
            binding.cardOfflineAiModel.btnRemoveAiModel.visibility = View.VISIBLE
        }
    }
    binding.cardOfflineAiModel.btnLaunchFloatingTutor.text = if (FloatingAiTutorService.isRunning) {
        if (isEn) "✕ Hide Floating AI Explainer" else "✕ फ्लोटिंग AI ट्यूटर बंद करें"
    } else {
        if (isEn) "🤖 Launch Floating AI Explainer (Aasan Bhasha)" else "🤖 फ्लोटिंग AI ट्यूटर खोलें (Aasan Bhasha)"
    }
}

