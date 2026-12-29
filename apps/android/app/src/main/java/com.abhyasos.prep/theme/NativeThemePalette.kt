package com.abhyasos.prep.theme

import android.content.Context
import android.graphics.Color
import com.abhyasos.prep.AppPreferences
import com.abhyasos.prep.AppThemeMode

/**
 * Single source of truth for native Android theme palettes across MainActivity,
 * SettingsActivity, FloatingAiTutorService, OnlineAiClassActivity, and native dialogs,
 * aligned with the WebView CSS theme tokens.
 */
internal data class NativeThemePalette(
    val topBarBg: Int,
    val surfaceBg: Int,
    val panelBg: Int,
    val inputBg: Int,
    val borderColor: Int,
    val primaryInk: Int,
    val secondaryInk: Int,
    val accentColor: Int,
    val brandSolid: Int,
    val isDark: Boolean
) {
    /** Readable foreground ink (white or dark slate) on top of [accentColor] / [brandSolid]. */
    val onAccentInk: Int
        get() = NativeThemePaletteResolver.contrastInkFor(accentColor)
}

internal data class ThemeDescriptor(
    val mode: AppThemeMode,
    val id: String,
    val labelEn: String,
    val labelHi: String,
    val descEn: String,
    val descHi: String,
    val bgColor: Int,
    val cardColor: Int,
    val accentColor: Int,
    val inkColor: Int
)

internal object NativeThemePaletteResolver {

    fun isLightColorInt(color: Int): Boolean {
        val lum = (0.299 * Color.red(color) + 0.587 * Color.green(color) + 0.114 * Color.blue(color)) / 255.0
        return lum > 0.62
    }

    fun contrastInkFor(backgroundColor: Int): Int {
        return if (isLightColorInt(backgroundColor)) Color.parseColor("#0F172A") else Color.WHITE
    }

    fun resolveCustomAccentOrNull(context: Context): Int? {
        val hex = AppPreferences.getCustomAccentHex(context)
        if (hex.isBlank()) return null
        return runCatching { Color.parseColor(hex) }.getOrNull()
    }

    fun allThemeDescriptors(): List<ThemeDescriptor> = listOf(
        ThemeDescriptor(
            mode = AppThemeMode.AMOLED_DARK,
            id = "abhyas-dark",
            labelEn = "Pitch-Black AMOLED",
            labelHi = "पिच-ब्लैक AMOLED",
            descEn = "Deep obsidian dark with emerald accents",
            descHi = "गहरा डार्क थीम · कम बैटरी खपत",
            bgColor = Color.parseColor("#09090B"),
            cardColor = Color.parseColor("#111318"),
            accentColor = Color.parseColor("#10B981"),
            inkColor = Color.parseColor("#F8FAFC")
        ),
        ThemeDescriptor(
            mode = AppThemeMode.LIGHT,
            id = "abhyas-light",
            labelEn = "Studio Light",
            labelHi = "स्टूडियो लाइट",
            descEn = "Crisp daylight studio white",
            descHi = "साफ़ और उजला डे-मोड थीम",
            bgColor = Color.parseColor("#F8FAFC"),
            cardColor = Color.parseColor("#FFFFFF"),
            accentColor = Color.parseColor("#059669"),
            inkColor = Color.parseColor("#0F172A")
        ),
        ThemeDescriptor(
            mode = AppThemeMode.EDITORIAL,
            id = "editorial",
            labelEn = "Editorial Paper",
            labelHi = "एडिटोरियल पेपर",
            descEn = "Calm off-white textbook paper",
            descHi = "किताब जैसा हल्का ऑफ-व्हाइट पेपर",
            bgColor = Color.parseColor("#FAF8F5"),
            cardColor = Color.parseColor("#FFFFFF"),
            accentColor = Color.parseColor("#2563EB"),
            inkColor = Color.parseColor("#1C1917")
        ),
        ThemeDescriptor(
            mode = AppThemeMode.SEPIA,
            id = "sepia",
            labelEn = "Warm Sepia",
            labelHi = "वॉर्म सेपिया",
            descEn = "Gentle cream paper for long reading",
            descHi = "लंबे अध्ययन के लिए आरामदायक क्रीम पेपर",
            bgColor = Color.parseColor("#F4ECD8"),
            cardColor = Color.parseColor("#FBF6EA"),
            accentColor = Color.parseColor("#1D4ED8"),
            inkColor = Color.parseColor("#3B2F2F")
        ),
        ThemeDescriptor(
            mode = AppThemeMode.MIDNIGHT,
            id = "midnight",
            labelEn = "Midnight Slate",
            labelHi = "मिडनाइट स्लेट",
            descEn = "Deep navy blue night study mode",
            descHi = "गहरा नेवी ब्लू नाइट स्टडी मोड",
            bgColor = Color.parseColor("#0B1120"),
            cardColor = Color.parseColor("#131C31"),
            accentColor = Color.parseColor("#3B82F6"),
            inkColor = Color.parseColor("#F8FAFC")
        ),
        ThemeDescriptor(
            mode = AppThemeMode.CYBER,
            id = "cyber",
            labelEn = "Cyber High-Contrast",
            labelHi = "साइबर हाई-कंट्रास्ट",
            descEn = "Pure black with high-contrast gold",
            descHi = "हाई-कंट्रास्ट ब्लैक और येलो एक्सेंट",
            bgColor = Color.parseColor("#050505"),
            cardColor = Color.parseColor("#0D0D10"),
            accentColor = Color.parseColor("#FACC15"),
            inkColor = Color.parseColor("#FFFFFF")
        ),
        ThemeDescriptor(
            mode = AppThemeMode.EYE_SHIELD,
            id = "eye-shield",
            labelEn = "Amber Eye-Shield",
            labelHi = "एम्बर आई-शील्ड",
            descEn = "Reduced blue-light amber comfort",
            descHi = "कम ब्लू-लाइट · रात की पढ़ाई के लिए सुरक्षित",
            bgColor = Color.parseColor("#080705"),
            cardColor = Color.parseColor("#12100C"),
            accentColor = Color.parseColor("#D97706"),
            inkColor = Color.parseColor("#F5EFE6")
        ),
        ThemeDescriptor(
            mode = AppThemeMode.SYSTEM,
            id = "system",
            labelEn = "System Auto",
            labelHi = "सिस्टम ऑटो",
            descEn = "Follows your phone's dark/light setting",
            descHi = "फ़ोन की डार्क/लाइट सेटिंग के अनुसार",
            bgColor = Color.parseColor("#1E293B"),
            cardColor = Color.parseColor("#334155"),
            accentColor = Color.parseColor("#10B981"),
            inkColor = Color.parseColor("#F8FAFC")
        )
    )

    fun resolve(context: Context): NativeThemePalette {
        val themeKey = AppPreferences.getResolvedThemeKey(context)
        val dark = AppPreferences.isDarkThemeActive(context)
        val customAccent = resolveCustomAccentOrNull(context)

        val topBarBg = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "high-contrast" -> Color.parseColor("#09090B")
            "cyber" -> Color.parseColor("#050505")
            "eye-shield" -> Color.parseColor("#080705")
            "midnight", "navy" -> Color.parseColor("#0B1120")
            "sepia" -> customAccent ?: Color.parseColor("#F4ECD8")
            "editorial" -> customAccent ?: Color.parseColor("#FAF8F5")
            else -> customAccent ?: Color.parseColor("#FFFFFF")
        }
        val surfaceBg = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "high-contrast" -> Color.parseColor("#09090B")
            "cyber" -> Color.parseColor("#050505")
            "eye-shield" -> Color.parseColor("#080705")
            "midnight", "navy" -> Color.parseColor("#0B1120")
            "sepia" -> Color.parseColor("#F4ECD8")
            "editorial" -> Color.parseColor("#FAF8F5")
            else -> Color.parseColor("#F8FAFC")
        }
        val panelBg = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "high-contrast" -> Color.parseColor("#111318")
            "cyber" -> Color.parseColor("#0D0D10")
            "eye-shield" -> Color.parseColor("#12100C")
            "midnight", "navy" -> Color.parseColor("#131C31")
            "sepia" -> Color.parseColor("#FBF6EA")
            "editorial" -> Color.parseColor("#FFFFFF")
            else -> Color.parseColor("#FFFFFF")
        }
        val inputBg = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "high-contrast" -> Color.parseColor("#181B22")
            "cyber" -> Color.parseColor("#141419")
            "eye-shield" -> Color.parseColor("#1A1712")
            "midnight", "navy" -> Color.parseColor("#1B2742")
            "sepia" -> Color.parseColor("#EBE0C7")
            "editorial" -> Color.parseColor("#F3EFE8")
            else -> Color.parseColor("#F1F5F9")
        }
        val borderColor = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "high-contrast" -> Color.parseColor("#1E2430")
            "cyber" -> Color.parseColor("#27272A")
            "eye-shield" -> Color.parseColor("#262118")
            "midnight", "navy" -> Color.parseColor("#1E293B")
            "sepia" -> Color.parseColor("#DFD1B4")
            "editorial" -> Color.parseColor("#E7E5E4")
            else -> Color.parseColor("#E2E8F0")
        }
        val primaryInk = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "high-contrast", "midnight", "navy" -> Color.parseColor("#F8FAFC")
            "cyber" -> Color.parseColor("#FFFFFF")
            "eye-shield" -> Color.parseColor("#F5EFE6")
            "sepia" -> Color.parseColor("#3B2F2F")
            "editorial" -> Color.parseColor("#1C1917")
            else -> Color.parseColor("#0F172A")
        }
        val secondaryInk = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "high-contrast", "midnight", "navy" -> Color.parseColor("#94A3B8")
            "cyber" -> Color.parseColor("#D4D4D8")
            "eye-shield" -> Color.parseColor("#C9BDA6")
            "sepia" -> Color.parseColor("#6B5748")
            "editorial" -> Color.parseColor("#57534E")
            else -> Color.parseColor("#475569")
        }
        val defaultAccent = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "high-contrast" -> Color.parseColor("#10B981")
            "cyber" -> Color.parseColor("#FACC15")
            "eye-shield" -> Color.parseColor("#D97706")
            "midnight", "navy" -> Color.parseColor("#3B82F6")
            "sepia" -> Color.parseColor("#1D4ED8")
            "editorial" -> Color.parseColor("#2563EB")
            else -> Color.parseColor("#059669")
        }
        val accentColor = customAccent ?: defaultAccent
        val brandSolid = accentColor
        return NativeThemePalette(
            topBarBg = topBarBg,
            surfaceBg = surfaceBg,
            panelBg = panelBg,
            inputBg = inputBg,
            borderColor = borderColor,
            primaryInk = primaryInk,
            secondaryInk = secondaryInk,
            accentColor = accentColor,
            brandSolid = brandSolid,
            isDark = dark
        )
    }
}
