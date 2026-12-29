package com.abhyasos.prep

import android.annotation.SuppressLint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlin.math.roundToInt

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
    if (hex.isBlank()) return if (isEn) "Theme Default" else "थीम डिफ़ॉल्ट"
    val match = accentPresets.firstOrNull { it.first.equals(hex, ignoreCase = true) }
    return match?.second?.substringBefore(" (") ?: hex.uppercase()
}

internal fun SettingsActivity.setupAppearanceSection() {
    val themeAllowed = AppPreferences.isFeatureEnabledCached(this, "theme_picker")
    binding.cardAppearance.rowThemePicker.visibility = if (themeAllowed) View.VISIBLE else View.GONE
    binding.cardAppearance.divAppearance1.visibility = if (themeAllowed) View.VISIBLE else View.GONE
    binding.cardAppearance.rowAccentPicker.visibility = if (themeAllowed) View.VISIBLE else View.GONE
    binding.cardAppearance.divAppearance2.visibility = if (themeAllowed) View.VISIBLE else View.GONE

    binding.cardAppearance.rowThemePicker.setOnClickListener {
        if (!AppPreferences.isFeatureEnabledCached(this, "theme_picker")) return@setOnClickListener
        runUiSafely("Choose theme") { showThemeGallerySheet() }
    }
    binding.cardAppearance.rowAccentPicker.setOnClickListener {
        if (!AppPreferences.isFeatureEnabledCached(this, "theme_picker")) return@setOnClickListener
        runUiSafely("Choose accent color") { showAccentPickerSheet() }
    }
    binding.cardAppearance.rowTextScale.setOnClickListener {
        runUiSafely("Choose text scale") { showTextScaleDialog() }
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showThemeGallerySheet() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val allowed = AppPreferences.getAllowedThemesCached(this)
    if (allowed.isEmpty()) return
    val descriptors = NativeThemePaletteResolver.allThemeDescriptors().filter { it.mode in allowed }
        .ifEmpty { NativeThemePaletteResolver.allThemeDescriptors().take(1) }
    val currentMode = AppPreferences.getThemeMode(this)
    val pal = NativeThemePaletteResolver.resolve(this)
    val dp = resources.displayMetrics.density

    val dialog = BottomSheetDialog(this)
    val scroll = ScrollView(this)
    val root = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(pal.panelBg)
        val p = (16 * dp).roundToInt()
        setPadding(p, p, p, (24 * dp).roundToInt())
    }
    scroll.addView(root)

    root.addView(TextView(this).apply {
        text = if (isEn) "🎨 Choose App Theme" else "🎨 ऐप थीम चुनें"
        setTextColor(pal.primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setTypeface(null, Typeface.BOLD)
    })
    root.addView(TextView(this).apply {
        text = if (isEn) {
            "Applies across dashboard, reader, AI tutor, and native screens."
        } else {
            "डैशबोर्ड, नोट्स रीडर, AI ट्यूटर और सभी स्क्रीन पर तुरंत लागू होता है।"
        }
        setTextColor(pal.secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (2 * dp).roundToInt(); bottomMargin = (12 * dp).roundToInt() }
    })

    for (desc in descriptors) {
        val selected = desc.mode == currentMode
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((12 * dp).roundToInt(), (10 * dp).roundToInt(), (12 * dp).roundToInt(), (10 * dp).roundToInt())
            background = GradientDrawable().apply {
                cornerRadius = 12 * dp
                setColor(if (selected) pal.inputBg else pal.surfaceBg)
                setStroke(
                    ((if (selected) 2f else 1f) * dp).roundToInt().coerceAtLeast(1),
                    if (selected) pal.accentColor else pal.borderColor
                )
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = (8 * dp).roundToInt() }
            setOnClickListener {
                AppPreferences.setThemeMode(this@showThemeGallerySheet, desc.mode)
                applyMediumLocalization()
                applyCurrentThemePalette()
                dialog.dismiss()
            }
        }

        // Mini preview swatch (theme bg + card dot + accent dot)
        val swatch = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                cornerRadius = 10 * dp
                setColor(desc.bgColor)
                setStroke((1 * dp).roundToInt().coerceAtLeast(1), pal.borderColor)
            }
            layoutParams = LinearLayout.LayoutParams((44 * dp).roundToInt(), (36 * dp).roundToInt())
                .apply { marginEnd = (12 * dp).roundToInt() }
        }
        swatch.addView(View(this).apply {
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(desc.accentColor)
            }
            layoutParams = LinearLayout.LayoutParams((16 * dp).roundToInt(), (16 * dp).roundToInt())
        })

        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        col.addView(TextView(this).apply {
            text = if (isEn) desc.labelEn else desc.labelHi
            setTextColor(pal.primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTypeface(null, Typeface.BOLD)
        })
        col.addView(TextView(this).apply {
            text = if (isEn) desc.descEn else desc.descHi
            setTextColor(pal.secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
        })

        row.addView(swatch)
        row.addView(col)
        if (selected) {
            row.addView(TextView(this).apply {
                text = "✓"
                setTextColor(pal.accentColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                setTypeface(null, Typeface.BOLD)
            })
        }
        root.addView(row)
    }

    dialog.setContentView(scroll)
    dialog.show()
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showAccentPickerSheet() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val currentHex = AppPreferences.getCustomAccentHex(this)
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
        text = if (isEn) "🖌️ Custom Accent Color" else "🖌️ कस्टम एक्सेंट रंग"
        setTextColor(pal.primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setTypeface(null, Typeface.BOLD)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    })

    for ((hex, label) in accentPresets) {
        val selected = if (hex == "CUSTOM") {
            currentHex.isNotBlank() && accentPresets.none { it.first.equals(currentHex, ignoreCase = true) }
        } else {
            currentHex.equals(hex, ignoreCase = true)
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((12 * dp).roundToInt(), (10 * dp).roundToInt(), (12 * dp).roundToInt(), (10 * dp).roundToInt())
            background = GradientDrawable().apply {
                cornerRadius = 11 * dp
                setColor(if (selected) pal.inputBg else pal.surfaceBg)
                setStroke(
                    ((if (selected) 2f else 1f) * dp).roundToInt().coerceAtLeast(1),
                    if (selected) pal.accentColor else pal.borderColor
                )
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = (7 * dp).roundToInt() }
            setOnClickListener {
                dialog.dismiss()
                if (hex == "CUSTOM") {
                    showCustomHexInputDialog()
                } else {
                    AppPreferences.setCustomAccentHex(this@showAccentPickerSheet, hex)
                    applyMediumLocalization()
                    applyCurrentThemePalette()
                }
            }
        }

        val dotColor = if (hex.startsWith("#")) {
            runCatching { android.graphics.Color.parseColor(hex) }.getOrDefault(pal.accentColor)
        } else {
            pal.accentColor
        }
        row.addView(View(this).apply {
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(dotColor)
                setStroke((1 * dp).roundToInt().coerceAtLeast(1), pal.borderColor)
            }
            layoutParams = LinearLayout.LayoutParams((20 * dp).roundToInt(), (20 * dp).roundToInt())
                .apply { marginEnd = (12 * dp).roundToInt() }
        })
        row.addView(TextView(this).apply {
            text = label
            setTextColor(pal.primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTypeface(null, if (selected) Typeface.BOLD else Typeface.NORMAL)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        })
        if (selected) {
            row.addView(TextView(this).apply {
                text = "✓"
                setTextColor(pal.accentColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                setTypeface(null, Typeface.BOLD)
            })
        }
        root.addView(row)
    }

    dialog.setContentView(root)
    dialog.show()
}

internal fun SettingsActivity.showTextScaleDialog() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val scales = listOf(0.9f to "90% (Compact)", 1.0f to "100% (Default)", 1.12f to "112% (Large)", 1.25f to "125% (Extra Large)")
    val curScale = AppPreferences.getUiScale(this)
    val curIdx = scales.indexOfFirst { kotlin.math.abs(it.first - curScale) < 0.04f }.coerceAtLeast(1)
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Text Size & Display Scale" else "टेक्स्ट साइज व स्क्रीन स्केल")
        .setSingleChoiceItems(scales.map { it.second }.toTypedArray(), curIdx) { dialog, which ->
            val picked = scales[which].first
            AppPreferences.setUiScale(this, picked)
            applyMediumLocalization()
            applyCurrentThemePalette()
            Toast.makeText(this, "Display scale set to ${(picked * 100).roundToInt()}%", Toast.LENGTH_SHORT).show()
            dialog.dismiss()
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
