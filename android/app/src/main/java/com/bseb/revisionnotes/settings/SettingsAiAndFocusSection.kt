package com.bseb.revisionnotes

import android.content.ContentValues
import android.content.Intent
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
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.OutputStreamWriter

internal fun SettingsActivity.setupOfflineAiModelCard() {
    val hostActivity = this
    syncFloatingAiSwitchUi()
    syncAiTierToggleUi()
    refreshOfflineAiModelUi()

    binding.cardOfflineAiModel.aiTierToggleGroup.addOnButtonCheckedListener { _, checkedId, isChecked ->
        if (!isChecked || isUpdatingToggleUi) return@addOnButtonCheckedListener
        val tier = if (checkedId == R.id.btnAiTierStandard) AiModelTier.STANDARD else AiModelTier.LITE
        OfflineAiTutorEngine.setSelectedTier(this, tier)
        refreshOfflineAiModelUi()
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
            MaterialAlertDialogBuilder(this)
                .setTitle(if (isEn) "Remove Small AI Model?" else "स्मॉल AI मॉडल हटाएँ?")
                .setMessage(
                    if (isEn) "This frees ~350 MB from filesDir/ai_models/. The instant offline NCERT Rule-Based Tutor stays active."
                    else "यह filesDir/ai_models/ से ~350 MB स्पेस खाली करेगा। तुरंत काम करने वाला ऑफ़लाइन NCERT Rule-Based Tutor सक्रिय रहेगा।"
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
    binding.cardFocusShield.switchFocusShieldAutoTimer.setOnCheckedChangeListener { _, checked ->
        if (isUpdatingToggleUi) return@setOnCheckedChangeListener
        AppPreferences.setFocusShieldAutoTimerEnabled(this, checked)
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
                    if (isEn) "📌 Confirm on your Home Screen to place the BSEB 2027 Widget!"
                    else "📌 विजेट जोड़ने के लिए होम स्क्रीन पर पुष्टि करें!",
                    Toast.LENGTH_LONG
                ).show()
            } else {
                MaterialAlertDialogBuilder(this)
                    .setTitle(if (isEn) "Add Countdown Widget" else "काउंटडाउन विजेट जोड़ें")
                    .setMessage(
                        if (isEn) "Long-press an empty space on your Home Screen → tap 'Widgets' → select 'BSEB Saarthi' → drag 'BSEB 2027 Exam Countdown' onto your screen."
                        else "होम स्क्रीन पर खाली जगह को देर तक दबाएँ → 'Widgets' चुनें → 'BSEB Saarthi' से 'BSEB 2027 Exam Countdown' रखें।"
                    )
                    .setPositiveButton("OK", null)
                    .show()
            }
        }
    }
}


internal fun SettingsActivity.refreshFocusShieldUi() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val serviceOn = true // Native-first Focus Shield: no Accessibility service required.
    val shieldOn = AppPreferences.isFocusShieldEnabled(this)
    val blockedCount = AppPreferences.getFocusShieldBlockedCount(this)
    isUpdatingToggleUi = true
    binding.cardFocusShield.switchFocusShieldMaster.isChecked = shieldOn
    binding.cardFocusShield.switchBlockInstaReels.isChecked = AppPreferences.isBlockInstaReelsEnabled(this)
    binding.cardFocusShield.switchBlockYtShorts.isChecked = AppPreferences.isBlockYtShortsEnabled(this)
    binding.cardFocusShield.switchFocusShieldAutoTimer.isChecked = AppPreferences.isFocusShieldAutoTimerEnabled(this)
    isUpdatingToggleUi = false
    binding.cardFocusShield.tvFocusShieldStatus.text = when {
        serviceOn && shieldOn -> if (isEn) "ACTIVE · $blockedCount blocked" else "सक्रिय · $blockedCount ब्लॉक"
        serviceOn -> if (isEn) "READY" else "तैयार"
        else -> if (isEn) "SETUP NEEDED" else "अनुमति ज़रूरी"
    }
    binding.cardFocusShield.btnEnableFocusShieldAccessibility.text = if (serviceOn) {
        if (isEn) "⚙️ Open Phone Focus Mode Settings" else "⚙️ Phone Focus Mode सेटिंग्स खोलें"
    } else {
        if (isEn) "⚙️ Open Phone Focus Mode Settings" else "⚙️ Phone Focus Mode सेटिंग्स खोलें"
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

