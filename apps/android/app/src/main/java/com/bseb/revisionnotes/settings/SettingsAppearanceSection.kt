package com.bseb.revisionnotes

import android.content.ContentValues
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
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
import java.io.File
import java.io.OutputStreamWriter

internal fun SettingsActivity.themeLabel(mode: AppThemeMode, isEn: Boolean): String {
    return when (mode) {
        AppThemeMode.EDITORIAL -> if (isEn) "Editorial Paper" else "एडिटोरियल पेपर"
        AppThemeMode.LIGHT -> if (isEn) "Studio Light" else "स्टूडियो लाइट"
        AppThemeMode.SEPIA -> if (isEn) "Warm Sepia" else "वॉर्म सेपिया"
        AppThemeMode.MIDNIGHT -> if (isEn) "Midnight Slate" else "मिडनाइट स्लेट"
        AppThemeMode.AMOLED_DARK -> if (isEn) "Pitch-Black AMOLED" else "पिच-ब्लैक AMOLED"
        AppThemeMode.CYBER -> if (isEn) "Cyber High-Contrast" else "साइबर हाई-कंट्रास्ट"
        AppThemeMode.EYE_SHIELD -> if (isEn) "Amber Eye-Shield" else "एम्बर आई-शील्ड"
        AppThemeMode.SYSTEM -> if (isEn) "System Auto" else "सिस्टम ऑटो"
    }
}


internal fun SettingsActivity.accentLabel(hex: String, isEn: Boolean): String {
    if (hex.isBlank()) return if (isEn) "Default" else "डिफ़ॉल्ट"
    val match = accentPresets.firstOrNull { it.first.equals(hex, ignoreCase = true) }
    return match?.second?.substringBefore(" (") ?: hex.uppercase()
}


internal fun SettingsActivity.setupAppearanceCard() {
    val themeAllowed = AppPreferences.isFeatureEnabledCached(this, "theme_picker")
    binding.cardAppearance.btnSelectTheme.visibility = if (themeAllowed) android.view.View.VISIBLE else android.view.View.GONE
    binding.cardAppearance.btnSelectAccent.visibility = if (themeAllowed) android.view.View.VISIBLE else android.view.View.GONE
    binding.cardAppearance.btnSelectTheme.setOnClickListener {
        if (!AppPreferences.isFeatureEnabledCached(this, "theme_picker")) return@setOnClickListener
        runUiSafely("Choose theme") { showThemePickerDialog() }
    }
    binding.cardAppearance.btnSelectAccent.setOnClickListener {
        if (!AppPreferences.isFeatureEnabledCached(this, "theme_picker")) return@setOnClickListener
        runUiSafely("Choose accent color") { showAccentPickerDialog() }
    }

    syncScaleToggleUi()
    binding.cardAppearance.scaleToggleGroup.addOnButtonCheckedListener { _, checkedId, isChecked ->
        if (!isChecked || isUpdatingToggleUi) return@addOnButtonCheckedListener
        runUiSafely("Change text scale") {
            val scale = when (checkedId) {
                R.id.btnScale90 -> 0.9f
                R.id.btnScale112 -> 1.12f
                R.id.btnScale125 -> 1.25f
                else -> 1.0f
            }
            AppPreferences.setUiScale(this, scale)
            applyCurrentThemePalette()
            Toast.makeText(this, "Display scale set to ${(scale * 100).toInt()}%", Toast.LENGTH_SHORT).show()
        }
    }
}


internal fun SettingsActivity.syncScaleToggleUi() {
    isUpdatingToggleUi = true
    val sc = AppPreferences.getUiScale(this)
    val btnId = when {
        sc <= 0.94f -> R.id.btnScale90
        sc >= 1.19f -> R.id.btnScale125
        sc >= 1.06f -> R.id.btnScale112
        else -> R.id.btnScale100
    }
    binding.cardAppearance.scaleToggleGroup.check(btnId)
    isUpdatingToggleUi = false
}


internal fun SettingsActivity.showThemePickerDialog() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val allowed = AppPreferences.getAllowedThemesCached(this)
    if (allowed.isEmpty()) return
    val allModes = listOf(
        AppThemeMode.EDITORIAL,
        AppThemeMode.LIGHT,
        AppThemeMode.SEPIA,
        AppThemeMode.MIDNIGHT,
        AppThemeMode.AMOLED_DARK,
        AppThemeMode.CYBER,
        AppThemeMode.EYE_SHIELD,
        AppThemeMode.SYSTEM
    )
    val modes = allModes.filter { it in allowed }.ifEmpty { listOf(AppThemeMode.AMOLED_DARK) }
    val labels = modes.map { themeLabel(it, isEn) }.toTypedArray()
    val currentIdx = modes.indexOf(AppPreferences.getThemeMode(this)).coerceAtLeast(0)
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Choose App Theme" else "ऐप थीम चुनें")
        .setSingleChoiceItems(labels, currentIdx) { dialog, which ->
            val chosen = modes[which]
            AppPreferences.setThemeMode(this, chosen)
            applyMediumLocalization()
            applyCurrentThemePalette()
            dialog.dismiss()
        }
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .show()
}


internal fun SettingsActivity.showAccentPickerDialog() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val currentHex = AppPreferences.getCustomAccentHex(this)
    val labels = accentPresets.map { it.second }.toTypedArray()
    val currentIdx = accentPresets.indexOfFirst { it.first.equals(currentHex, ignoreCase = true) }
        .let { if (it >= 0) it else if (currentHex.isNotBlank()) accentPresets.lastIndex else 0 }

    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Custom Accent Color" else "कस्टम एक्सेंट रंग")
        .setSingleChoiceItems(labels, currentIdx) { dialog, which ->
            val picked = accentPresets[which].first
            dialog.dismiss()
            if (picked == "CUSTOM") {
                showCustomHexInputDialog()
            } else {
                AppPreferences.setCustomAccentHex(this, picked)
                applyMediumLocalization()
                applyCurrentThemePalette()
            }
        }
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .show()
}


internal fun SettingsActivity.showCustomHexInputDialog() {
    val hostActivity = this
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val input = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_TEXT
        hint = "#0F4C5C"
        setText(AppPreferences.getCustomAccentHex(hostActivity).ifBlank { "#0F4C5C" })
        setPadding(40, 28, 40, 24)
    }
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Enter Hex Color (#RRGGBB)" else "हेक्स रंग दर्ज करें (#RRGGBB)")
        .setView(input)
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .setPositiveButton(if (isEn) "Apply" else "लागू करें") { _, _ ->
            val raw = input.text?.toString().orEmpty().trim()
            val normalized = if (raw.startsWith("#")) raw else "#$raw"
            if (Regex("^#[0-9A-Fa-f]{6}$").matches(normalized)) {
                AppPreferences.setCustomAccentHex(this, normalized.uppercase())
                applyMediumLocalization()
                applyCurrentThemePalette()
            } else {
                Toast.makeText(this, "Invalid hex color. Use format #RRGGBB.", Toast.LENGTH_SHORT).show()
            }
        }
        .show()
}

