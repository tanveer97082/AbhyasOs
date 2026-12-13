package com.bseb.revisionnotes.theme

import android.content.Context
import android.graphics.Color
import com.bseb.revisionnotes.AppPreferences

/**
 * Single source of truth for native Android theme palettes across MainActivity,
 * SettingsActivity, and native dialogs, aligned with the WebView CSS theme tokens.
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
)

internal object NativeThemePaletteResolver {

    fun isLightColorInt(color: Int): Boolean {
        val lum = (0.299 * Color.red(color) + 0.587 * Color.green(color) + 0.114 * Color.blue(color)) / 255.0
        return lum > 0.62
    }

    fun resolveCustomAccentOrNull(context: Context): Int? {
        val hex = AppPreferences.getCustomAccentHex(context)
        if (hex.isBlank()) return null
        return runCatching { Color.parseColor(hex) }.getOrNull()
    }

    fun resolve(context: Context): NativeThemePalette {
        val themeKey = AppPreferences.getResolvedThemeKey(context)
        val dark = AppPreferences.isDarkThemeActive(context)
        val customAccent = resolveCustomAccentOrNull(context)

        val topBarBg = when (themeKey) {
            "abhyas-dark", "amoled", "forest" -> Color.parseColor("#09090B")
            "cyber", "high-contrast" -> Color.parseColor("#050505")
            "eye-shield" -> Color.parseColor("#080705")
            "midnight", "navy" -> Color.parseColor("#0B1120")
            "sepia" -> customAccent ?: Color.parseColor("#F4ECD8")
            "editorial" -> customAccent ?: Color.parseColor("#FAF8F5")
            else -> customAccent ?: Color.parseColor("#FFFFFF")
        }
        val surfaceBg = when (themeKey) {
            "abhyas-dark", "amoled", "forest" -> Color.parseColor("#09090B")
            "cyber", "high-contrast" -> Color.parseColor("#050505")
            "eye-shield" -> Color.parseColor("#080705")
            "midnight", "navy" -> Color.parseColor("#0B1120")
            "sepia" -> Color.parseColor("#F4ECD8")
            "editorial" -> Color.parseColor("#FAF8F5")
            else -> Color.parseColor("#F8FAFC")
        }
        val panelBg = when (themeKey) {
            "abhyas-dark", "amoled", "forest" -> Color.parseColor("#111318")
            "cyber", "high-contrast" -> Color.parseColor("#0D0D10")
            "eye-shield" -> Color.parseColor("#12100C")
            "midnight", "navy" -> Color.parseColor("#131C31")
            "sepia" -> Color.parseColor("#FBF6EA")
            "editorial" -> Color.parseColor("#FFFFFF")
            else -> Color.parseColor("#FFFFFF")
        }
        val inputBg = when (themeKey) {
            "abhyas-dark", "amoled", "forest" -> Color.parseColor("#181B22")
            "cyber", "high-contrast" -> Color.parseColor("#141419")
            "eye-shield" -> Color.parseColor("#1A1712")
            "midnight", "navy" -> Color.parseColor("#1B2742")
            "sepia" -> Color.parseColor("#EBE0C7")
            "editorial" -> Color.parseColor("#F3EFE8")
            else -> Color.parseColor("#F1F5F9")
        }
        val borderColor = when (themeKey) {
            "abhyas-dark", "amoled", "forest" -> Color.parseColor("#1E2430")
            "cyber", "high-contrast" -> Color.parseColor("#27272A")
            "eye-shield" -> Color.parseColor("#262118")
            "midnight", "navy" -> Color.parseColor("#1E293B")
            "sepia" -> Color.parseColor("#DFD1B4")
            "editorial" -> Color.parseColor("#E7E5E4")
            else -> Color.parseColor("#E2E8F0")
        }
        val primaryInk = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "midnight", "navy" -> Color.parseColor("#F8FAFC")
            "cyber", "high-contrast" -> Color.parseColor("#FFFFFF")
            "eye-shield" -> Color.parseColor("#F5EFE6")
            "sepia" -> Color.parseColor("#3B2F2F")
            "editorial" -> Color.parseColor("#1C1917")
            else -> Color.parseColor("#0F172A")
        }
        val secondaryInk = when (themeKey) {
            "abhyas-dark", "amoled", "forest", "midnight", "navy" -> Color.parseColor("#94A3B8")
            "cyber", "high-contrast" -> Color.parseColor("#D4D4D8")
            "eye-shield" -> Color.parseColor("#C9BDA6")
            "sepia" -> Color.parseColor("#6B5748")
            "editorial" -> Color.parseColor("#57534E")
            else -> Color.parseColor("#475569")
        }
        val defaultAccent = when (themeKey) {
            "abhyas-dark", "amoled", "forest" -> Color.parseColor("#2563EB")
            "cyber", "high-contrast" -> Color.parseColor("#FACC15")
            "eye-shield" -> Color.parseColor("#D97706")
            "midnight", "navy" -> Color.parseColor("#3B82F6")
            "sepia" -> Color.parseColor("#1D4ED8")
            "editorial" -> Color.parseColor("#2563EB")
            else -> Color.parseColor("#2563EB")
        }
        val accentColor = customAccent ?: defaultAccent
        val brandSolid = customAccent ?: Color.parseColor("#2563EB")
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
