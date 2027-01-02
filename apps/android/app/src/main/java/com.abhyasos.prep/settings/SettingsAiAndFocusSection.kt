package com.abhyasos.prep

import android.Manifest
import android.annotation.SuppressLint
import android.app.TimePickerDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.text.InputType
import android.util.TypedValue
import android.view.View
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.abhyasos.prep.databinding.IncludeSettingsFocusShieldBinding
import com.abhyasos.prep.databinding.SheetSettingsOfflineAiBinding
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.switchmaterial.SwitchMaterial
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.Calendar
import kotlin.math.roundToInt

internal fun SettingsActivity.setupAiAndOpenCodeSection() {
    val aiTutorAllowed = AppPreferences.isFeatureEnabledCached(this, "ai_tutor")
    val aiModelDlAllowed = AppPreferences.isFeatureEnabledCached(this, "ai_model_download")
    val focusAllowed = AppPreferences.isFeatureEnabledCached(this, "focus_shield")

    binding.tvCatAi.visibility = if (aiTutorAllowed || aiModelDlAllowed) View.VISIBLE else View.GONE
    binding.cardOfflineAiModel.root.visibility = if (aiTutorAllowed || aiModelDlAllowed) View.VISIBLE else View.GONE
    binding.cardOfflineAiModel.rowFloatingBubble.visibility = if (aiTutorAllowed) View.VISIBLE else View.GONE
    binding.cardOfflineAiModel.divAi3.visibility = if (aiTutorAllowed && aiModelDlAllowed) View.VISIBLE else View.GONE
    binding.cardOfflineAiModel.rowOfflineAiModel.visibility = if (aiModelDlAllowed) View.VISIBLE else View.GONE

    binding.cardReadingPrefs.divReading3.visibility = if (focusAllowed) View.VISIBLE else View.GONE
    binding.cardReadingPrefs.rowFocusShield.visibility = if (focusAllowed) View.VISIBLE else View.GONE

    syncFloatingAiSwitchUi()
    refreshOpenCodeUi()
    refreshOfflineAiModelUi()

    binding.cardOfflineAiModel.rowOpenCodeAi.setOnClickListener {
        runUiSafely("OpenCode AI Settings") {
            showOpenCodeConfigSheet(this) {
                refreshOpenCodeUi()
                applyMediumLocalization()
            }
        }
    }

    binding.cardOfflineAiModel.rowOnlineAiClass.setOnClickListener {
        runUiSafely("Launch AI Online Class") {
            startActivity(Intent(this, OnlineAiClassActivity::class.java))
        }
    }

    binding.cardOfflineAiModel.rowFloatingBubble.setOnClickListener {
        binding.cardOfflineAiModel.switchFloatingAiBubble.toggle()
    }

    binding.cardOfflineAiModel.switchFloatingAiBubble.setOnCheckedChangeListener { _, isChecked ->
        if (isUpdatingToggleUi) return@setOnCheckedChangeListener
        runUiSafely("Toggle Floating AI Tutor Bubble") {
            val isEn = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language == "en" else false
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

    binding.cardOfflineAiModel.rowOfflineAiModel.setOnClickListener {
        runUiSafely("Open Offline AI Model Manager") { showOfflineAiModelSheet() }
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.refreshOpenCodeUi() {
    val isEn = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language == "en" else false
    val pal = NativeThemePaletteResolver.resolve(this)
    val cfg = OpenCodeAiClient.getConfig(this)
    if (cfg.isReady) {
        val preset = OpenCodeProviderPreset.fromId(cfg.providerId)
        binding.cardOfflineAiModel.tvOpenCodeSub.text =
            "${preset.labelEn} · ${cfg.model} (${cfg.apiKeyMask})"
        binding.cardOfflineAiModel.tvOpenCodeBadge.text = if (cfg.preferOnline) "ACTIVE" else "READY"
    } else if (!cfg.enabled) {
        binding.cardOfflineAiModel.tvOpenCodeSub.text = if (isEn) "Disabled" else "निष्क्रिय"
        binding.cardOfflineAiModel.tvOpenCodeBadge.text = "OFF"
    } else {
        binding.cardOfflineAiModel.tvOpenCodeSub.text = if (isEn) {
            "Tap to add your OpenCode / OpenRouter / Gemini API key"
        } else {
            "फुल AI क्लास के लिए अपनी OpenCode / API Key डालें"
        }
        binding.cardOfflineAiModel.tvOpenCodeBadge.text = if (isEn) "SETUP" else "सेट करें"
    }
    // Badge text must stay ≥4.5:1 against the card surface in both themes.
    binding.cardOfflineAiModel.tvOpenCodeBadge.setTextColor(pal.primaryInk)
}

internal fun SettingsActivity.syncFloatingAiSwitchUi() {
    isUpdatingToggleUi = true
    binding.cardOfflineAiModel.switchFloatingAiBubble.isChecked =
        AppPreferences.isFloatingAiBubbleEnabled(this) || FloatingAiTutorService.isRunning
    isUpdatingToggleUi = false
}

internal fun SettingsActivity.setupExperienceAndFocusSection() {
    isUpdatingToggleUi = true
    binding.cardReadingPrefs.switchKeepScreenAwake.isChecked = AppPreferences.isKeepScreenAwakeEnabled(this)
    binding.cardReadingPrefs.switchHapticFeedback.isChecked = AppPreferences.isHapticFeedbackEnabled(this)
    isUpdatingToggleUi = false

    binding.cardReadingPrefs.rowKeepAwake.setOnClickListener {
        binding.cardReadingPrefs.switchKeepScreenAwake.toggle()
    }
    binding.cardReadingPrefs.switchKeepScreenAwake.setOnCheckedChangeListener { _, checked ->
        if (!isUpdatingToggleUi) AppPreferences.setKeepScreenAwakeEnabled(this, checked)
    }

    binding.cardReadingPrefs.rowHaptic.setOnClickListener {
        binding.cardReadingPrefs.switchHapticFeedback.toggle()
    }
    binding.cardReadingPrefs.switchHapticFeedback.setOnCheckedChangeListener { _, checked ->
        if (!isUpdatingToggleUi) AppPreferences.setHapticFeedbackEnabled(this, checked)
    }

    binding.cardReadingPrefs.rowStudyReminders.setOnClickListener {
        runUiSafely("Configure Study Reminders") { showStudyRemindersSheet() }
    }

    binding.cardReadingPrefs.rowFocusShield.setOnClickListener {
        runUiSafely("Configure Focus Shield") { showFocusShieldSheet() }
    }

    refreshRemindersSummaryUi()
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.refreshRemindersSummaryUi() {
    val isEn = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language == "en" else false
    val enabled = AppPreferences.isNotificationsEnabled(this)
    val start = AppPreferences.getNotificationQuietStart(this).ifBlank { "22:00" }
    val end = AppPreferences.getNotificationQuietEnd(this).ifBlank { "06:00" }
    val daysLabel = quietDaysLabel(AppPreferences.getNotificationQuietDays(this), isEn)
    val nowActive = AppPreferences.isNowInNotificationQuietHours(this)
    binding.cardReadingPrefs.tvRemindersSub.text = if (enabled) {
        if (isEn) "ON · Quiet hours: $start – $end ($daysLabel)${if (nowActive) " · Quiet now" else ""}" else "चालू · शांत समय: $start – $end ($daysLabel)${if (nowActive) " · शांत समय चालू है" else ""}"
    } else {
        if (isEn) "OFF · Tap to enable study reminders" else "बंद · रिमाइंडर चालू करने के लिए टैप करें"
    }
}

/** Human-readable short label for the selected quiet-hours days. */
private fun SettingsActivity.quietDaysLabel(days: Set<Int>, isEn: Boolean): String {
    return if (days.size == 7) {
        if (isEn) "Every day" else "हर दिन"
    } else {
        days.map {
            when (it) {
                Calendar.MONDAY -> if (isEn) "Mon" else "सोम"
                Calendar.TUESDAY -> if (isEn) "Tue" else "मंगल"
                Calendar.WEDNESDAY -> if (isEn) "Wed" else "बुध"
                Calendar.THURSDAY -> if (isEn) "Thu" else "गुरु"
                Calendar.FRIDAY -> if (isEn) "Fri" else "शुक्र"
                Calendar.SATURDAY -> if (isEn) "Sat" else "शनि"
                Calendar.SUNDAY -> if (isEn) "Sun" else "रवि"
                else -> ""
            }
        }.joinToString(", ")
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showStudyRemindersSheet() {
    val isEn = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language == "en" else false
    val pal = NativeThemePaletteResolver.resolve(this)
    val dp = resources.displayMetrics.density

    val dialog = BottomSheetDialog(this)
    val root = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(pal.panelBg)
        val p = (16 * dp).roundToInt()
        setPadding(p, p, p, (24 * dp).roundToInt())
    }

    root.addView(TextView(this).apply {
        text = if (isEn) "🔔 Study Reminders & Quiet Hours" else "🔔 अध्ययन रिमाइंडर व शांत समय"
        setTextColor(pal.primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setTypeface(null, Typeface.BOLD)
    })

    val trackCol = Color.argb(70, Color.red(pal.accentColor), Color.green(pal.accentColor), Color.blue(pal.accentColor))
    val ctx = this@showStudyRemindersSheet
    val swEnabled = SwitchMaterial(this).apply {
        text = if (isEn) "Enable Study Reminders" else "अध्ययन रिमाइंडर चालू करें"
        isChecked = AppPreferences.isNotificationsEnabled(ctx)
        setTextColor(pal.primaryInk)
        thumbTintList = ColorStateList.valueOf(pal.accentColor)
        trackTintList = ColorStateList.valueOf(trackCol)
        contentDescription = getString(R.string.cd_notifications_enabled_switch)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (10 * dp).roundToInt() }
        setOnCheckedChangeListener { _, checked ->
            if (isUpdatingToggleUi) return@setOnCheckedChangeListener
            val ctx = this@showStudyRemindersSheet
            if (checked && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) {
                // Android 13+: the preference only commits once the user grants POST_NOTIFICATIONS.
                // The launcher below commits the preference and refreshes the summary.
                ctx.notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                return@setOnCheckedChangeListener
            }
            AppPreferences.setNotificationsEnabled(ctx, checked)
            refreshRemindersSummaryUi()
        }
    }
    root.addView(swEnabled)

    root.addView(TextView(this).apply {
        text = if (isEn) "Do-Not-Disturb Window" else "शांत समय (Do-Not-Disturb)"
        setTextColor(pal.secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTypeface(null, Typeface.BOLD)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (10 * dp).roundToInt(); bottomMargin = (6 * dp).roundToInt() }
    })

    val timeRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
    }

    fun showTimePicker(btn: MaterialButton, currentVal: String, prefix: String, onSave: (String) -> Unit) {
        val cal = Calendar.getInstance()
        val parts = currentVal.split(":")
        val h = parts.getOrNull(0)?.toIntOrNull() ?: cal.get(Calendar.HOUR_OF_DAY)
        val m = parts.getOrNull(1)?.toIntOrNull() ?: 0
        TimePickerDialog(this, { _, sh, sm ->
            val t = String.format("%02d:%02d", sh, sm)
            btn.text = "$prefix: $t"
            btn.contentDescription = "$prefix $t"
            onSave(t)
            refreshRemindersSummaryUi()
        }, h, m, true).show()
    }

    val startVal = AppPreferences.getNotificationQuietStart(this).ifBlank { "22:00" }
    val endVal = AppPreferences.getNotificationQuietEnd(this).ifBlank { "06:00" }
    val startLbl = if (isEn) "Quiet From" else "कब से"
    val endLbl = if (isEn) "Quiet To" else "कब तक"

    val btnStart = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = "$startLbl: $startVal"
        contentDescription = "$startLbl $startVal"
        isAllCaps = false
        setTextColor(pal.primaryInk)
        backgroundTintList = ColorStateList.valueOf(pal.inputBg)
        strokeColor = ColorStateList.valueOf(pal.borderColor)
        cornerRadius = (10 * dp).roundToInt()
        layoutParams = LinearLayout.LayoutParams(0, (48 * dp).roundToInt(), 1f).apply { marginEnd = (6 * dp).roundToInt() }
        setOnClickListener {
            showTimePicker(this, AppPreferences.getNotificationQuietStart(ctx).ifBlank { "22:00" }, startLbl) save@{ t ->
                val other = AppPreferences.getNotificationQuietEnd(ctx).ifBlank { "06:00" }
                if (t == other) {
                    Toast.makeText(
                        ctx,
                        if (isEn) "Quiet From and Quiet To must be different times." else "शांत समय की शुरुआत और अंत अलग-अलग होनी चाहिए।",
                        Toast.LENGTH_SHORT
                    ).show()
                    return@save
                }
                AppPreferences.setNotificationQuietStart(ctx, t)
            }
        }
    }
    val btnEnd = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = "$endLbl: $endVal"
        contentDescription = "$endLbl $endVal"
        isAllCaps = false
        setTextColor(pal.primaryInk)
        backgroundTintList = ColorStateList.valueOf(pal.inputBg)
        strokeColor = ColorStateList.valueOf(pal.borderColor)
        cornerRadius = (10 * dp).roundToInt()
        layoutParams = LinearLayout.LayoutParams(0, (48 * dp).roundToInt(), 1f).apply { marginStart = (6 * dp).roundToInt() }
        setOnClickListener {
            showTimePicker(this, AppPreferences.getNotificationQuietEnd(ctx).ifBlank { "06:00" }, endLbl) save@{ t ->
                val other = AppPreferences.getNotificationQuietStart(ctx).ifBlank { "22:00" }
                if (t == other) {
                    Toast.makeText(
                        ctx,
                        if (isEn) "Quiet From and Quiet To must be different times." else "शांत समय की शुरुआत और अंत अलग-अलग होनी चाहिए।",
                        Toast.LENGTH_SHORT
                    ).show()
                    return@save
                }
                AppPreferences.setNotificationQuietEnd(ctx, t)
            }
        }
    }
    timeRow.addView(btnStart)
    timeRow.addView(btnEnd)
    root.addView(timeRow)

    // ---- Days-of-week selection for the quiet window ----
    root.addView(TextView(this).apply {
        text = if (isEn) "Quiet days" else "शांत दिन"
        setTextColor(pal.secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTypeface(null, Typeface.BOLD)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (10 * dp).roundToInt(); bottomMargin = (6 * dp).roundToInt() }
    })

    val savedDays = AppPreferences.getNotificationQuietDays(ctx)
    val selectedDays = mutableSetOf<Int>()
    selectedDays.addAll(savedDays)
    val daySpecs = listOf(
        Calendar.MONDAY to if (isEn) "M" else "सोम",
        Calendar.TUESDAY to if (isEn) "T" else "मंगल",
        Calendar.WEDNESDAY to if (isEn) "W" else "बुध",
        Calendar.THURSDAY to if (isEn) "T" else "गुरु",
        Calendar.FRIDAY to if (isEn) "F" else "शुक्र",
        Calendar.SATURDAY to if (isEn) "S" else "शनि",
        Calendar.SUNDAY to if (isEn) "S" else "रवि"
    )
    fun styleDayButton(btn: MaterialButton, selected: Boolean) {
        if (selected) {
            btn.backgroundTintList = ColorStateList.valueOf(pal.accentColor)
            btn.strokeColor = ColorStateList.valueOf(pal.accentColor)
            btn.setTextColor(Color.WHITE)
            btn.contentDescription = "${btn.text} ${getString(R.string.cd_day_selected)}"
        } else {
            btn.backgroundTintList = ColorStateList.valueOf(pal.inputBg)
            btn.strokeColor = ColorStateList.valueOf(pal.borderColor)
            btn.setTextColor(pal.primaryInk)
            btn.contentDescription = "${btn.text} ${getString(R.string.cd_day_not_selected)}"
        }
    }
    val daysRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
    }
    daySpecs.forEach { (calDay, label) ->
        val btn = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = label
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            cornerRadius = (8 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                width = (48 * dp).roundToInt()
                height = (48 * dp).roundToInt()
                marginEnd = (6 * dp).roundToInt()
                bottomMargin = (6 * dp).roundToInt()
            }
        }
        styleDayButton(btn, selectedDays.contains(calDay))
        btn.setOnClickListener {
            if (selectedDays.contains(calDay)) selectedDays.remove(calDay) else selectedDays.add(calDay)
            AppPreferences.setNotificationQuietDays(ctx, selectedDays)
            styleDayButton(btn, selectedDays.contains(calDay))
            refreshRemindersSummaryUi()
        }
        daysRow.addView(btn)
    }
    root.addView(daysRow)

    root.addView(TextView(this).apply {
        text = if (isEn) "No study notifications will ring during your quiet window." else "इस शांत समय के दौरान कोई अध्ययन सूचना नहीं बजेगी।"
        setTextColor(pal.secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (8 * dp).roundToInt() }
    })

    dialog.setContentView(root)
    dialog.show()
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showOfflineAiModelSheet() {
    val host = this
    val isEn = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language == "en" else false
    val pal = NativeThemePaletteResolver.resolve(this)
    val sheet = SheetSettingsOfflineAiBinding.inflate(layoutInflater)
    activeOfflineAiBinding = sheet

    val dialog = BottomSheetDialog(this)
    dialog.setContentView(sheet.root)
    dialog.setOnDismissListener {
        activeOfflineAiBinding = null
    }

    sheet.offlineAiSheetRoot.setBackgroundColor(pal.panelBg)
    sheet.tvAiModelHeading.setTextColor(pal.primaryInk)
    sheet.tvAiSheetStatusBadge.setTextColor(pal.accentColor)
    sheet.tvAiModelDesc.setTextColor(pal.secondaryInk)
    sheet.btnDownloadAiModel.backgroundTintList = ColorStateList.valueOf(pal.brandSolid)
    sheet.btnDownloadAiModel.setTextColor(pal.onAccentInk)
    sheet.btnRemoveAiModel.backgroundTintList = ColorStateList.valueOf(pal.inputBg)
    val aiDangerText = if (pal.isDark) Color.parseColor("#F87171") else Color.parseColor("#B91C1C")
    sheet.btnRemoveAiModel.setTextColor(aiDangerText)
    sheet.btnRemoveAiModel.strokeColor = ColorStateList.valueOf(aiDangerText)

    sheet.tvAiModelHeading.text = if (isEn) "🧠 Offline On-Device AI Model" else "🧠 ऑफ़लाइन ऑन-डिवाइस AI मॉडल"

    fun syncTierUi() {
        isUpdatingToggleUi = true
        val tier = OfflineAiTutorEngine.getSelectedTier(host)
        sheet.aiTierToggleGroup.check(if (tier == AiModelTier.STANDARD) R.id.btnAiTierStandard else R.id.btnAiTierLite)
        styleSegmentedGroup(
            listOf(sheet.btnAiTierLite, sheet.btnAiTierStandard),
            sheet.aiTierToggleGroup.checkedButtonId,
            pal.inputBg,
            pal.borderColor,
            pal.primaryInk,
            pal.brandSolid,
            pal.onAccentInk
        )
        isUpdatingToggleUi = false
    }

    fun updateDesc() {
        val st = OfflineAiTutorEngine.getStatus(host)
        val tierName = if (st.modelTier == "standard") "Standard" else "Lite"
        sheet.tvAiModelDesc.text = if (isEn) {
            "Instant NCERT simplifier works offline now (0 MB). Optional $tierName AI (~${st.approxMb} MB) downloads to filesDir/ai_models/."
        } else {
            "ऑफ़लाइन NCERT सिम्प्लिफ़ायर अभी तैयार है (0 MB)। वैकल्पिक $tierName AI (~${st.approxMb} MB) filesDir/ai_models/ में डाउनलोड किया जा सकता है।"
        }
    }

    sheet.aiTierToggleGroup.addOnButtonCheckedListener { _, checkedId, isChecked ->
        if (!isChecked || isUpdatingToggleUi) return@addOnButtonCheckedListener
        val tier = if (checkedId == R.id.btnAiTierStandard) AiModelTier.STANDARD else AiModelTier.LITE
        OfflineAiTutorEngine.setSelectedTier(host, tier)
        syncTierUi()
        updateDesc()
        refreshOfflineAiModelUi()
    }

    sheet.btnDownloadAiModel.setOnClickListener {
        val snap = OfflineAiTutorEngine.getStatus(host)
        when (snap.state) {
            AiModelState.DOWNLOADING -> {
                OfflineAiTutorEngine.pauseDownload()
                refreshOfflineAiModelUi()
            }
            AiModelState.SMALL_MODEL_ACTIVE -> {
                Toast.makeText(host, "Small AI Model is already active.", Toast.LENGTH_SHORT).show()
            }
            AiModelState.RULE_BASED_ACTIVE, AiModelState.PAUSED -> {
                startOfflineAiModelDownload()
            }
        }
    }

    sheet.btnRemoveAiModel.setOnClickListener {
        val snap = OfflineAiTutorEngine.getStatus(host)
        val freedMb = if (snap.downloadedBytes > 0L) (snap.downloadedBytes / (1024L * 1024L)).coerceAtLeast(1L) else snap.approxMb.toLong()
        val tierName = if (snap.modelTier == "standard") "Standard" else "Lite"
        MaterialAlertDialogBuilder(host)
            .setTitle(if (isEn) "Remove $tierName AI Model?" else "$tierName AI मॉडल हटाएँ?")
            .setMessage(
                if (isEn) "Frees ~$freedMb MB. Instant offline NCERT Rule-Based Tutor stays active."
                else "यह ~$freedMb MB स्पेस खाली करेगा। ऑफ़लाइन Rule-Based Tutor सक्रिय रहेगा।"
            )
            .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
            .setPositiveButton(if (isEn) "Remove" else "हटाएँ") { _, _ ->
                lifecycleScope.launch {
                    withContext(Dispatchers.IO) { OfflineAiTutorEngine.removeModel(host) }
                    refreshOfflineAiModelUi()
                    refreshOfflineAndStorageSummaryUi()
                    FloatingAiTutorService.refreshThemeIfRunning(host)
                    Toast.makeText(
                        host,
                        if (isEn) "Model removed · Rule-Based Tutor Active" else "मॉडल हटाया गया · Rule-Based Tutor सक्रिय",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
            .show()
    }

    syncTierUi()
    updateDesc()
    refreshOfflineAiModelUi()
    dialog.show()
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showFocusShieldSheet() {
    val host = this
    val isEn = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language == "en" else false
    val pal = NativeThemePaletteResolver.resolve(this)
    val sheet = IncludeSettingsFocusShieldBinding.inflate(layoutInflater)
    activeFocusShieldBinding = sheet

    val dialog = BottomSheetDialog(this)
    dialog.setContentView(sheet.root)
    dialog.setOnDismissListener {
        activeFocusShieldBinding = null
    }

    sheet.focusShieldSheetRoot.setBackgroundColor(pal.panelBg)
    sheet.tvFocusShieldHeading.setTextColor(pal.primaryInk)
    sheet.tvFocusShieldStatus.setTextColor(pal.accentColor)
    sheet.tvFocusShieldDesc.setTextColor(pal.secondaryInk)
    sheet.tvFocusShieldPinStatus.setTextColor(pal.secondaryInk)

    val trackCol = Color.argb(70, Color.red(pal.accentColor), Color.green(pal.accentColor), Color.blue(pal.accentColor))
    listOf(
        sheet.switchFocusShieldMaster,
        sheet.switchBlockInstaReels,
        sheet.switchBlockYtShorts,
        sheet.switchBlockYtEntertainment,
        sheet.switchFocusShieldAutoTimer
    ).forEach { sw ->
        sw.setTextColor(pal.primaryInk)
        sw.thumbTintList = ColorStateList.valueOf(pal.accentColor)
        sw.trackTintList = ColorStateList.valueOf(trackCol)
    }

    sheet.btnEnableFocusShieldAccessibility.backgroundTintList = ColorStateList.valueOf(pal.brandSolid)
    sheet.btnEnableFocusShieldAccessibility.setTextColor(pal.onAccentInk)
    listOf(sheet.btnManageFocusShieldPin, sheet.btnPinCountdownWidgetSettings).forEach { btn ->
        btn.backgroundTintList = ColorStateList.valueOf(pal.inputBg)
        btn.setTextColor(pal.accentColor)
        btn.strokeColor = ColorStateList.valueOf(pal.accentColor)
    }

    sheet.tvFocusShieldHeading.text = if (isEn) "🛡️ Focus Shield (Reels & Shorts)" else "🛡️ फ़ोकस शील्ड (Reels & Shorts)"
    sheet.switchFocusShieldMaster.text = if (isEn) "Enable Focus Shield (Synced with Quick Tile)" else "फ़ोकस शील्ड चालू करें (Quick Tile सिंक)"
    sheet.switchBlockInstaReels.text = if (isEn) "Block Instagram Reels" else "Instagram Reels ब्लॉक करें"
    sheet.switchBlockYtShorts.text = if (isEn) "Block YouTube Shorts (Keep study videos open)" else "YouTube Shorts ब्लॉक करें (पढ़ाई के वीडियो खुले रहें)"
    sheet.switchBlockYtEntertainment.text = if (isEn) "Block YouTube Entertainment (Keep lectures open)" else "YouTube मनोरंजन ब्लॉक करें (लेक्चर खुले रहें)"
    sheet.switchFocusShieldAutoTimer.text = if (isEn) "Auto-Enable During Focus Timer" else "फ़ोकस टाइमर के दौरान अपने-आप चालू"
    sheet.btnPinCountdownWidgetSettings.text = if (isEn) "📌 Add Countdown Widget to Home Screen" else "📌 होम स्क्रीन पर काउंटडाउन विजेट जोड़ें"

    sheet.switchFocusShieldMaster.setOnCheckedChangeListener { _, checked ->
        if (isUpdatingToggleUi) return@setOnCheckedChangeListener
        AppPreferences.setFocusShieldEnabled(host, checked)
        refreshFocusShieldUi()
        if (checked) {
            Toast.makeText(
                host,
                "Now turn ON your phone's native Focus Mode / DND to pause distracting apps.",
                Toast.LENGTH_LONG
            ).show()
        }
    }
    sheet.switchBlockInstaReels.setOnCheckedChangeListener { _, checked ->
        if (!isUpdatingToggleUi) AppPreferences.setBlockInstaReelsEnabled(host, checked)
    }
    sheet.switchBlockYtShorts.setOnCheckedChangeListener { _, checked ->
        if (!isUpdatingToggleUi) AppPreferences.setBlockYtShortsEnabled(host, checked)
    }
    sheet.switchBlockYtEntertainment.setOnCheckedChangeListener { _, checked ->
        if (!isUpdatingToggleUi) AppPreferences.setBlockYtEntertainmentEnabled(host, checked)
    }
    sheet.switchFocusShieldAutoTimer.setOnCheckedChangeListener { _, checked ->
        if (!isUpdatingToggleUi) AppPreferences.setFocusShieldAutoTimerEnabled(host, checked)
    }
    sheet.btnManageFocusShieldPin.setOnClickListener {
        runUiSafely("Manage Focus Shield PIN") { showFocusShieldPinDialog() }
    }
    sheet.btnEnableFocusShieldAccessibility.setOnClickListener {
        runUiSafely("Open Phone Focus Settings") {
            val wellbeingIntent = packageManager.getLaunchIntentForPackage("com.google.android.apps.wellbeing")
            if (wellbeingIntent != null) startActivity(wellbeingIntent)
            else startActivity(Intent(Settings.ACTION_SOUND_SETTINGS))
        }
    }
    sheet.btnPinCountdownWidgetSettings.setOnClickListener {
        runUiSafely("Pin Countdown Widget") {
            val pinned = ExamCountdownWidgetProvider.requestPinWidget(host)
            if (pinned) {
                Toast.makeText(
                    host,
                    if (isEn) "📌 Confirm on your Home Screen to place the AbhyasOS Widget!"
                    else "📌 विजेट जोड़ने के लिए होम स्क्रीन पर पुष्टि करें!",
                    Toast.LENGTH_LONG
                ).show()
            } else {
                MaterialAlertDialogBuilder(host)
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

    refreshFocusShieldUi()
    dialog.show()
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.refreshFocusShieldUi() {
    val isEn = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language == "en" else false
    val pal = NativeThemePaletteResolver.resolve(this)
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

    val statusText = when {
        nativeFocusActive && shieldOn -> if (isEn) "FOCUS ON · $blockedCount" else "फ़ोकस चालू · $blockedCount"
        shieldOn -> if (isEn) "SHIELD ON" else "शील्ड चालू"
        nativeFocusActive -> if (isEn) "PHONE FOCUS ON" else "फ़ोन फ़ोकस चालू"
        usageAccessGranted -> if (isEn) "READY" else "तैयार"
        else -> if (isEn) "OFF" else "बंद"
    }
    binding.cardReadingPrefs.tvFocusShieldStatus.text = statusText
    binding.cardReadingPrefs.tvFocusShieldStatus.setTextColor(pal.accentColor)

    val sheet = activeFocusShieldBinding ?: return
    isUpdatingToggleUi = true
    sheet.switchFocusShieldMaster.isChecked = shieldOn
    sheet.switchBlockInstaReels.isChecked = AppPreferences.isBlockInstaReelsEnabled(this)
    sheet.switchBlockYtShorts.isChecked = AppPreferences.isBlockYtShortsEnabled(this)
    sheet.switchBlockYtEntertainment.isChecked = AppPreferences.isBlockYtEntertainmentEnabled(this)
    sheet.switchFocusShieldAutoTimer.isChecked = AppPreferences.isFocusShieldAutoTimerEnabled(this)
    isUpdatingToggleUi = false

    sheet.tvFocusShieldStatus.text = statusText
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
    sheet.tvFocusShieldDesc.text = "$focusSummary\n$baseDesc"

    sheet.btnEnableFocusShieldAccessibility.text = when {
        nativeFocusActive -> if (isEn) "⚙️ Phone Focus Active · Open Settings" else "⚙️ Phone Focus सक्रिय · सेटिंग्स खोलें"
        wellbeingInstalled -> if (isEn) "⚙️ Open Digital Wellbeing / Focus Mode" else "⚙️ Digital Wellbeing / Focus Mode खोलें"
        else -> if (isEn) "⚙️ Open Phone Focus / DND Settings" else "⚙️ Phone Focus / DND सेटिंग्स खोलें"
    }

    val hasPin = AppPreferences.hasFocusShieldPin(this)
    sheet.tvFocusShieldPinStatus.text = if (hasPin) {
        if (isEn) "Study Unlock PIN: Custom PIN Set" else "स्टडी अनलॉक PIN: कस्टम PIN सेट है"
    } else {
        if (isEn) "Study Unlock PIN: Default (2027)" else "स्टडी अनलॉक PIN: डिफ़ॉल्ट (2027)"
    }
    sheet.btnManageFocusShieldPin.text = if (hasPin) {
        if (isEn) "🔑 Change / Clear Study Unlock PIN" else "🔑 स्टडी अनलॉक PIN बदलें / हटाएँ"
    } else {
        if (isEn) "🔑 Set Study Unlock PIN" else "🔑 स्टडी अनलॉक PIN सेट करें"
    }
}

private fun SettingsActivity.showFocusShieldPinDialog() {
    val isEn = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language == "en" else false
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
            refreshOfflineAndStorageSummaryUi()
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

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.applyOfflineAiModelSnapshot(snap: AiModelStatusSnapshot) {
    val isEn = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language == "en" else false
    val mb = snap.approxMb
    binding.cardOfflineAiModel.tvAiModelStatusBadge.text = snap.statusLabel
    binding.cardOfflineAiModel.tvOfflineAiSub.text = when (snap.state) {
        AiModelState.SMALL_MODEL_ACTIVE ->
            if (isEn) "${snap.modelTier.uppercase()} (~$mb MB) · Ready offline" else "${snap.modelTier.uppercase()} (~$mb MB) · ऑफ़लाइन तैयार"
        AiModelState.DOWNLOADING ->
            if (isEn) "Downloading ${snap.progressPercent}%..." else "डाउनलोड हो रहा है ${snap.progressPercent}%..."
        AiModelState.PAUSED ->
            if (isEn) "Paused at ${snap.progressPercent}% · Tap to resume" else "${snap.progressPercent}% पर रुका · जारी रखें"
        AiModelState.RULE_BASED_ACTIVE ->
            if (isEn) "0 MB Rule-Based active · Optional ${mb} MB AI" else "0 MB Rule-Based सक्रिय · वैकल्पिक ${mb} MB AI"
    }

    val sheet = activeOfflineAiBinding ?: return
    sheet.tvAiSheetStatusBadge.text = snap.statusLabel
    when (snap.state) {
        AiModelState.RULE_BASED_ACTIVE -> {
            sheet.progressAiModel.visibility = View.GONE
            sheet.btnDownloadAiModel.isEnabled = true
            sheet.btnDownloadAiModel.text = if (snap.modelTier == "standard") {
                if (isEn) "⬇️ Download Standard AI (~$mb MB)" else "⬇️ स्टैंडर्ड AI डाउनलोड करें (~$mb MB)"
            } else {
                if (isEn) "⚡ Download Ultra-Fast Lite AI (~$mb MB)" else "⚡ अल्ट्रा-फ़ास्ट लाइट AI डाउनलोड करें (~$mb MB)"
            }
            sheet.btnRemoveAiModel.visibility = View.GONE
        }
        AiModelState.DOWNLOADING -> {
            sheet.progressAiModel.visibility = View.VISIBLE
            sheet.progressAiModel.isIndeterminate = snap.progressPercent <= 0
            sheet.progressAiModel.progress = snap.progressPercent
            sheet.btnDownloadAiModel.isEnabled = true
            sheet.btnDownloadAiModel.text =
                if (isEn) "⏸ Pause (${snap.progressPercent}%)" else "⏸ रोकें (${snap.progressPercent}%)"
            sheet.btnRemoveAiModel.visibility = View.VISIBLE
        }
        AiModelState.PAUSED -> {
            sheet.progressAiModel.visibility = View.VISIBLE
            sheet.progressAiModel.isIndeterminate = false
            sheet.progressAiModel.progress = snap.progressPercent
            sheet.btnDownloadAiModel.isEnabled = true
            sheet.btnDownloadAiModel.text =
                if (isEn) "▶ Resume Download (${snap.progressPercent}%)" else "▶ फिर से शुरू करें (${snap.progressPercent}%)"
            sheet.btnRemoveAiModel.visibility = View.VISIBLE
        }
        AiModelState.SMALL_MODEL_ACTIVE -> {
            sheet.progressAiModel.visibility = View.GONE
            sheet.btnDownloadAiModel.isEnabled = true
            sheet.btnDownloadAiModel.text =
                if (isEn) "✓ Ready · ${snap.modelTier.uppercase()} Offline Active" else "✓ तैयार · ${snap.modelTier.uppercase()} ऑफ़लाइन सक्रिय"
            sheet.btnRemoveAiModel.visibility = View.VISIBLE
        }
    }
}
