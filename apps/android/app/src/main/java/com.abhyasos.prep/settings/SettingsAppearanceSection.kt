package com.abhyasos.prep

import android.annotation.SuppressLint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.util.TypedValue
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlin.math.roundToInt

internal fun SettingsActivity.themeLabel(mode: AppThemeMode, isEn: Boolean, isUr: Boolean): String {
    return when (mode) {
        AppThemeMode.EDITORIAL -> if (isUr) "ایڈیٹوریل پیپر" else if (isEn) "Editorial Paper" else "एडिटोरियल पेपर"
        AppThemeMode.LIGHT -> if (isUr) "اسٹوڈیو لائٹ" else if (isEn) "Studio Light" else "स्टूडियो लाइट"
        AppThemeMode.SEPIA -> if (isUr) "وارم سپیا" else if (isEn) "Warm Sepia" else "वॉर्म सेपिया"
        AppThemeMode.MIDNIGHT -> if (isUr) "مڈنائیٹ سلیٹ" else if (isEn) "Midnight Slate" else "मिडनाइट स्लेट"
        AppThemeMode.AMOLED_DARK -> if (isUr) "پچ بلیک AMOLED" else if (isEn) "Pitch-Black AMOLED" else "पिच-ब्लैक AMOLED"
        AppThemeMode.CYBER -> if (isUr) "سائبر ہائی کنٹراسٹ" else if (isEn) "Cyber High-Contrast" else "साइबर हाई-कंट्रास्ट"
        AppThemeMode.EYE_SHIELD -> if (isUr) "ایمبر آئ شیلڈ" else if (isEn) "Amber Eye-Shield" else "एम्बर आई-शील्ड"
        AppThemeMode.SYSTEM -> if (isUr) "سیٹم آٹو" else if (isEn) "System Auto" else "सिस्टम ऑटो"
    }
}

internal fun SettingsActivity.accentLabel(hex: String, isEn: Boolean, isUr: Boolean): String {
    if (hex.isBlank()) return if (isUr) "تھیم ڈیفالٹ" else if (isEn) "Theme Default" else "थीम डिफ़ॉल्ट"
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
    binding.cardAppearance.rowLanguagePicker.setOnClickListener {
        runUiSafely("Choose language") { showLanguagePickerDialog() }
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showThemeGallerySheet() {
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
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
        text = if (isUr) "🎨 ایپ تھیم منتخب کریں" else if (isEn) "🎨 Choose App Theme" else "🎨 ऐप थीम चुनें"
        setTextColor(pal.primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setTypeface(null, Typeface.BOLD)
    })
    root.addView(TextView(this).apply {
        text = if (isUr) {
            "ڈیش بورڈ، نوٹس ریڈر، AI ٹیوٹر اور تمام اسکرین پر لاگو ہوتا ہے۔"
        } else if (isEn) {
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
        val rowLabel = when {
            isUr -> themeUrduLabel(desc.mode)
            isEn -> desc.labelEn
            else -> desc.labelHi
        }
        val rowDesc = when {
            isUr -> themeUrduDesc(desc.mode)
            isEn -> desc.descEn
            else -> desc.descHi
        }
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
            text = rowLabel
            setTextColor(pal.primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTypeface(null, Typeface.BOLD)
        })
        col.addView(TextView(this).apply {
            text = rowDesc
            setTextColor(pal.secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
        })

        row.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES)
        row.contentDescription = when {
            isUr -> "$rowLabel۔ $rowDesc" + (if (selected) "، منتخب ہے" else "")
            isEn -> "$rowLabel. $rowDesc" + (if (selected) ", selected" else "")
            else -> "$rowLabel. $rowDesc" + (if (selected) ", चयनित है" else "")
        }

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
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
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
        text = if (isUr) "🖌️ کسٹم ایکسینٹ رنگ" else if (isEn) "🖌️ Custom Accent Color" else "🖌️ कस्टम एक्सेंट रंग"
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
        row.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES)
        row.contentDescription = when {
            isUr -> "$label ایکسینٹ" + (if (selected) "، منتخب ہے" else "")
            isEn -> "$label accent" + (if (selected) ", selected" else "")
            else -> "$label एक्सेंट" + (if (selected) ", चयनित है" else "")
        }
        root.addView(row)
    }

    dialog.setContentView(root)
    dialog.show()
}

internal fun SettingsActivity.showTextScaleDialog() {
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
    val scales = listOf(0.9f to "90% (Compact)", 1.0f to "100% (Default)", 1.12f to "112% (Large)", 1.25f to "125% (Extra Large)")
    val curScale = AppPreferences.getUiScale(this)
    val curIdx = scales.indexOfFirst { kotlin.math.abs(it.first - curScale) < 0.04f }.coerceAtLeast(1)
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isUr) "تحریر کا سائز اور ڈسپلے سکیل" else if (isEn) "Text Size & Display Scale" else "टेक्स्ट साइज व स्क्रीन स्केल")
        .setSingleChoiceItems(scales.map { it.second }.toTypedArray(), curIdx) { dialog, which ->
            val picked = scales[which].first
            AppPreferences.setUiScale(this, picked)
            applyMediumLocalization()
            applyCurrentThemePalette()
            Toast.makeText(this, "Display scale set to ${(picked * 100).roundToInt()}%", Toast.LENGTH_SHORT).show()
            dialog.dismiss()
        }
        .setNegativeButton(if (isUr) "منسوخ کریں" else if (isEn) "Cancel" else "रद्द करें", null)
        .show()
}

internal fun SettingsActivity.showCustomHexInputDialog() {
    val hostActivity = this
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
    val input = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_TEXT
        hint = "#0F4C5C"
        setText(AppPreferences.getCustomAccentHex(hostActivity).ifBlank { "#0F4C5C" })
        setPadding(40, 28, 40, 24)
    }
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isUr) "رنگ کا کوڈ (#RRGGBB) لکھیں" else if (isEn) "Enter Hex Color (#RRGGBB)" else "हेक्स रंग दर्ज करें (#RRGGBB)")
        .setView(input)
        .setNegativeButton(if (isUr) "منسوخ کریں" else if (isEn) "Cancel" else "रद्द करें", null)
        .setPositiveButton(if (isUr) "لاگو کریں" else if (isEn) "Apply" else "लागू करें") { _, _ ->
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

internal fun SettingsActivity.showLanguagePickerDialog() {
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
    val items = arrayOf("English", "हिन्दी", "اردو")
    val curIdx = when (lang) { "ur" -> 2; "hi" -> 1; else -> 0 }
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isUr) "زبان منتخب کریں" else if (isEn) "Choose App Language" else "ऐप भाषा चुनें")
        .setSingleChoiceItems(items, curIdx) { dialog, which ->
            val next = when (which) { 1 -> "hi"; 2 -> "ur"; else -> "en" }
            if (next != lang) {
                AppPreferences.setAppLanguage(this, next)
                applyAppLocale(this)
                applyMediumLocalization()
                applyCurrentThemePalette()
                recreate()
            }
            dialog.dismiss()
        }
        .setNegativeButton(if (isUr) "منسوخ کریں" else if (isEn) "Cancel" else "रद्द करें", null)
        .show()
}

/** Urdu theme labels for the gallery sheet (Nastaliq script). */
internal fun SettingsActivity.themeUrduLabel(mode: AppThemeMode): String = when (mode) {
    AppThemeMode.EDITORIAL -> "ایڈیٹوریل پیپر"
    AppThemeMode.LIGHT -> "اسٹوڈیو لائٹ"
    AppThemeMode.SEPIA -> "وارم سپیا"
    AppThemeMode.MIDNIGHT -> "مڈنائیٹ سلیٹ"
    AppThemeMode.AMOLED_DARK -> "پچ بلیک AMOLED"
    AppThemeMode.CYBER -> "سائبر ہائی کنٹراسٹ"
    AppThemeMode.EYE_SHIELD -> "ایمبر آئ شیلڈ"
    AppThemeMode.SYSTEM -> "سیٹم آٹو"
}

/** Urdu theme descriptions for the gallery sheet. */
internal fun SettingsActivity.themeUrduDesc(mode: AppThemeMode): String = when (mode) {
    AppThemeMode.EDITORIAL -> "کتاب جیسا ہلکا برآمدہ پیپر"
    AppThemeMode.LIGHT -> "روشن دن کا موڈ"
    AppThemeMode.SEPIA -> "لمبی مطالعے کے لیے کریم رنگ کا پیپر"
    AppThemeMode.MIDNIGHT -> "رات کے مطالعے کے لیے گہرا نیلا موڈ"
    AppThemeMode.AMOLED_DARK -> "گہرا سیاہ موڈ، کم بیٹری خرچ"
    AppThemeMode.CYBER -> "ہائی کنٹراسٹ سیاہ اور سنہری"
    AppThemeMode.EYE_SHIELD -> "کم نیلی روشنی، آرام دہ"
    AppThemeMode.SYSTEM -> "فون کی سیٹنگ کے مطابق"
}
