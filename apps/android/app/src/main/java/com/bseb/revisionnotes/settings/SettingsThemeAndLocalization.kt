package com.bseb.revisionnotes

import android.annotation.SuppressLint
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
import com.bseb.revisionnotes.theme.NativeThemePaletteResolver
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.OutputStreamWriter

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.applyMediumLocalization() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val themeStr = themeLabel(AppPreferences.getThemeMode(this), isEn)
    val accentStr = accentLabel(AppPreferences.getCustomAccentHex(this), isEn)
    val enabledSet = AppPreferences.getEnabledSubjects(this)
    val subjectsSummary = if (enabledSet.size <= 3) {
        subjectCatalog.filter { it.first in enabledSet }
            .joinToString(", ") { (if (isEn) it.third else it.second).substringBefore(" (") }
    } else {
        if (isEn) "${enabledSet.size} / ${subjectCatalog.size} Subjects Active"
        else "${enabledSet.size} / ${subjectCatalog.size} विषय सक्रिय"
    }

    binding.tvSettingsTopTitle.text = if (isEn) "Settings" else "सेटिंग्स (Settings)"
    binding.cardAppearance.tvAppearanceHeading.text = if (isEn) "Appearance & Theme" else "थीम और दिखावट (Appearance)"
    binding.cardAppearance.btnSelectTheme.text = if (isEn) "Theme: $themeStr ▾" else "थीम: $themeStr ▾"
    binding.cardAppearance.btnSelectAccent.text = if (isEn) "Accent: $accentStr ▾" else "एक्सेंट: $accentStr ▾"
    binding.cardAppearance.tvTextScaleLbl.text = if (isEn) "App Text Size & Display Scale" else "टेक्स्ट साइज व स्क्रीन स्केल"

    binding.cardStudyPrefs.tvStudyHeading.text = if (isEn) "2M / 5M Answer Evaluator" else "2M / 5M उत्तर मूल्यांकन"
    val profileName = AppPreferences.getStudentName(this).ifBlank { if (isEn) "Student" else "विद्यार्थी" }
    val profileDistrict = AppPreferences.getStudentDistrict(this)
    binding.cardStudyPrefs.tvStudentNameLbl.text = if (isEn) "Student Profile & District" else "विद्यार्थी प्रोफ़ाइल व जिला"
    binding.cardStudyPrefs.btnEditStudentName.text = "$profileName · $profileDistrict  ✎"
    binding.cardStudyPrefs.tvStudyMediumLbl.text = if (isEn) "Study Medium" else "अध्ययन माध्यम"
    binding.cardStudyPrefs.btnSelectMedium.text = if (isEn) "English Medium ▾" else "हिंदी माध्यम (Hindi Medium) ▾"
    binding.cardStudyPrefs.tvActiveSubjectsLbl.text = if (isEn) "Active Subjects (Multi-Select)" else "सक्रिय विषय (मल्टी-सेलेक्ट)"
    binding.cardStudyPrefs.btnSelectSubjects.text = "$subjectsSummary ▾"
    val evalMode = AppPreferences.getSubjectiveEvaluator(this)
    val aiStatus = OfflineAiTutorEngine.getStatus(this)
    val modelActive = aiStatus.state == AiModelState.SMALL_MODEL_ACTIVE
    val aiTierName = if (aiStatus.modelTier == "standard") "Standard" else "Lite"
    val aiApproxMb = aiStatus.approxMb
    binding.cardStudyPrefs.tvEvaluatorLbl.text = if (isEn) "2M / 5M Evaluator" else "2M / 5M मूल्यांकन"
    binding.cardStudyPrefs.btnSelectEvaluator.text = if (evalMode == "small_ai") {
        if (modelActive) {
            if (isEn) "Small On-Device AI (~$aiApproxMb MB) ▾" else "स्मॉल ऑन-डिवाइस AI (~$aiApproxMb MB) ▾"
        } else {
            if (isEn) "Small AI (Fallback: Rubric) ▾" else "स्मॉल AI (फ़ॉलबैक: रुब्रिक) ▾"
        }
    } else {
        if (isEn) "NCERT Rubric (0 MB) ▾" else "NCERT रुब्रिक (0 MB) ▾"
    }

    binding.cardReadingPrefs.tvReadingPrefsHeading.text = if (isEn) "Reading & Exam Experience" else "पठन और परीक्षा अनुभव"
    binding.cardOfflineAiModel.tvAiModelHeading.text = if (isEn) "🧠 Offline AI Tutor & Floating Window" else "🧠 ऑफ़लाइन AI ट्यूटर व फ्लोटिंग विंडो"
    binding.cardOfflineAiModel.switchFloatingAiBubble.text = if (isEn) "Enable Floating AI Tutor Bubble" else "फ्लोटिंग AI ट्यूटर बबल सक्रिय करें"
    binding.cardOfflineAiModel.tvAiModelDesc.text = if (isEn) {
        "Instant NCERT simplifier works offline now (0 MB). Selected $aiTierName AI (~$aiApproxMb MB) downloads on demand to filesDir/ai_models/."
    } else {
        "ऑफ़लाइन NCERT सिम्प्लिफ़ायर अभी तैयार है (0 MB)। चुना गया $aiTierName AI (~$aiApproxMb MB) filesDir/ai_models/ में डाउनलोड किया जा सकता है।"
    }
    refreshOfflineAiModelUi()

    binding.cardFocusShield.tvFocusShieldHeading.text = if (isEn) "🛡️ Focus Shield (Reels & Shorts)" else "🛡️ फ़ोकस शील्ड (Reels & Shorts)"
    binding.cardFocusShield.switchFocusShieldMaster.text = if (isEn) "Enable Focus Shield (Synced with Quick Tile)" else "फ़ोकस शील्ड चालू करें (Quick Tile सिंक)"
    binding.cardFocusShield.switchBlockInstaReels.text = if (isEn) "Block Instagram Reels" else "Instagram Reels ब्लॉक करें"
    binding.cardFocusShield.switchBlockYtShorts.text = if (isEn) "Block YouTube Shorts (Keep study videos open)" else "YouTube Shorts ब्लॉक करें (पढ़ाई के वीडियो खुले रहें)"
    binding.cardFocusShield.switchBlockYtEntertainment.text = if (isEn) "Block YouTube Entertainment (Keep lectures open)" else "YouTube मनोरंजन ब्लॉक करें (लेक्चर खुले रहें)"
    binding.cardFocusShield.switchFocusShieldAutoTimer.text = if (isEn) "Auto-Enable During Focus Timer" else "फ़ोकस टाइमर के दौरान अपने-आप चालू"
    binding.cardFocusShield.btnPinCountdownWidgetSettings.text = if (isEn) "📌 Add Countdown Widget to Home Screen" else "📌 होम स्क्रीन पर काउंटडाउन विजेट जोड़ें"
    refreshFocusShieldUi()

    binding.cardBackupStorage.tvBackupHeading.text = if (isEn) "Backup & Storage" else "बैकअप और स्टोरेज"
    binding.cardBackupStorage.btnExportBackup.text = if (isEn) "💾 Export JSON" else "💾 बैकअप एक्सपोर्ट"
    binding.cardBackupStorage.btnRestoreBackup.text = if (isEn) "📂 Restore" else "📂 रिस्टोर करें"
    binding.cardBackupStorage.btnClearPdfCache.text = if (isEn) "🧹 Clear Cache" else "🧹 कैश साफ़ करें"
    binding.cardBackupStorage.btnResetAnalytics.text = if (isEn) "🗑 Reset Stats" else "🗑 प्रगति रीसेट"

    binding.cardUpdates.tvUpdatesHeading.text = if (isEn) "App Share & Live Updates" else "ऐप शेयर एवं लाइव अपडेट"
    binding.cardUpdates.btnShareAppApk.text = if (isEn) "📤 Share Offline App (APK)" else "📤 ऑफलाइन ऐप शेयर करें (APK)"
    binding.cardUpdates.btnCheckOtaUpdates.text = if (isEn) "⚡ OTA Sync" else "⚡ OTA अपडेट"
    binding.cardUpdates.btnCheckUpdates.text = if (isEn) "📦 APK Update" else "📦 APK अपडेट"
    refreshOemStoreUpdateButton()
}


internal fun SettingsActivity.styleSegmentedGroup(
    buttons: List<MaterialButton>,
    checkedId: Int,
    idleBg: Int,
    cardStroke: Int,
    textPrimary: Int,
    accentBg: Int,
    accentFg: Int
) {
    buttons.forEach { btn ->
        val selected = btn.id == checkedId
        btn.backgroundTintList = ColorStateList.valueOf(if (selected) accentBg else idleBg)
        btn.setTextColor(if (selected) accentFg else textPrimary)
        btn.strokeColor = ColorStateList.valueOf(if (selected) accentBg else cardStroke)
    }
}


internal fun SettingsActivity.applyCurrentThemePalette() {
    val palette = NativeThemePaletteResolver.resolve(this)
    val dark = palette.isDark
    val bg = palette.surfaceBg
    val cardBg = palette.panelBg
    val cardStroke = palette.borderColor
    val topBarBg = palette.topBarBg
    val textPrimary = palette.primaryInk
    val textSecondary = palette.secondaryInk
    val accentText = palette.accentColor
    val accentSolidBg = palette.brandSolid
    val releaseBoxBg = palette.inputBg

    val isLightTopBar = NativeThemePaletteResolver.isLightColorInt(topBarBg)
    val topBarInk = if (isLightTopBar) textPrimary else Color.WHITE

    @Suppress("DEPRECATION")
    run {
        window.statusBarColor = topBarBg
        window.navigationBarColor = bg
    }
    WindowInsetsControllerCompat(window, binding.settingsRoot).apply {
        isAppearanceLightStatusBars = isLightTopBar
        isAppearanceLightNavigationBars = !dark
    }

    binding.settingsRoot.setBackgroundColor(bg)
    binding.settingsTopBar.setBackgroundColor(topBarBg)
    binding.btnSettingsBack.setTextColor(topBarInk)
    binding.tvSettingsTopTitle.setTextColor(topBarInk)

    listOf(
        binding.cardAppearance.root,
        binding.cardStudyPrefs.root,
        binding.cardReadingPrefs.root,
        binding.cardOfflineAiModel.root,
        binding.cardFocusShield.root,
        binding.cardBackupStorage.root,
        binding.cardUpdates.root
    ).forEach { card ->
        card.setCardBackgroundColor(cardBg)
        card.strokeColor = cardStroke
    }

    listOf(
        binding.cardAppearance.tvAppearanceHeading,
        binding.cardStudyPrefs.tvStudyHeading,
        binding.cardReadingPrefs.tvReadingPrefsHeading,
        binding.cardOfflineAiModel.tvAiModelHeading,
        binding.cardFocusShield.tvFocusShieldHeading,
        binding.cardBackupStorage.tvBackupHeading,
        binding.cardUpdates.tvUpdatesHeading,
        binding.cardUpdates.tvReleaseTitle
    ).forEach { it.setTextColor(textPrimary) }

    listOf(
        binding.cardAppearance.tvTextScaleLbl,
        binding.cardStudyPrefs.tvStudentNameLbl,
        binding.cardStudyPrefs.tvStudyMediumLbl,
        binding.cardStudyPrefs.tvActiveSubjectsLbl,
        binding.cardStudyPrefs.tvEvaluatorLbl,
        binding.cardOfflineAiModel.tvAiModelDesc,
        binding.cardFocusShield.tvFocusShieldDesc,
        binding.cardFocusShield.tvFocusShieldPinStatus,
        binding.cardFocusShield.tvUninstallGuardStatus,
        binding.cardBackupStorage.tvStorageUsage,
        binding.cardUpdates.tvOtaBundleVersion,
        binding.cardUpdates.tvOtaLastSynced,
        binding.cardUpdates.tvGoogleAuthStatus,
        binding.cardUpdates.tvOtaStatus,
        binding.cardUpdates.tvUpdateStatus,
        binding.cardUpdates.tvReleaseNotes,
        binding.cardUpdates.tvDownloadProgress
    ).forEach { it.setTextColor(textSecondary) }

    binding.cardOfflineAiModel.tvAiModelStatusBadge.setTextColor(accentText)
    binding.cardFocusShield.tvFocusShieldStatus.setTextColor(accentText)
    binding.cardUpdates.tvInstalledVersion.setTextColor(accentText)
    binding.cardUpdates.tvReleaseSize.setTextColor(accentText)
    binding.cardUpdates.tvUpdateStatusBadge.setTextColor(accentText)
    binding.cardUpdates.layoutVersionSummary.setCardBackgroundColor(releaseBoxBg)
    binding.cardUpdates.layoutVersionSummary.strokeColor = cardStroke
    binding.cardUpdates.layoutReleaseDetails.setCardBackgroundColor(releaseBoxBg)
    binding.cardUpdates.layoutReleaseDetails.strokeColor = cardStroke

    listOf(
        binding.cardReadingPrefs.switchKeepScreenAwake,
        binding.cardReadingPrefs.switchHapticFeedback,
        binding.cardOfflineAiModel.switchFloatingAiBubble,
        binding.cardFocusShield.switchFocusShieldMaster,
        binding.cardFocusShield.switchBlockInstaReels,
        binding.cardFocusShield.switchBlockYtShorts,
        binding.cardFocusShield.switchBlockYtEntertainment,
        binding.cardFocusShield.switchFocusShieldAutoTimer
    ).forEach { toggle ->
        toggle.setTextColor(textPrimary)
        toggle.thumbTintList = ColorStateList.valueOf(accentText)
        toggle.trackTintList = ColorStateList.valueOf(
            Color.argb(64, Color.red(accentText), Color.green(accentText), Color.blue(accentText))
        )
    }

    listOf(
        binding.cardAppearance.btnSelectTheme,
        binding.cardAppearance.btnSelectAccent,
        binding.cardStudyPrefs.btnEditStudentName,
        binding.cardStudyPrefs.btnSelectMedium,
        binding.cardStudyPrefs.btnSelectSubjects,
        binding.cardStudyPrefs.btnSelectEvaluator,
        binding.cardBackupStorage.btnRestoreBackup,
        binding.cardBackupStorage.btnClearPdfCache
    ).forEach { btn ->
        btn.backgroundTintList = ColorStateList.valueOf(releaseBoxBg)
        btn.setTextColor(textPrimary)
        btn.strokeColor = ColorStateList.valueOf(cardStroke)
    }

    styleSegmentedGroup(
        listOf(binding.cardAppearance.btnScale90, binding.cardAppearance.btnScale100, binding.cardAppearance.btnScale112, binding.cardAppearance.btnScale125),
        binding.cardAppearance.scaleToggleGroup.checkedButtonId,
        releaseBoxBg,
        cardStroke,
        textPrimary,
        accentSolidBg,
        Color.WHITE
    )

    styleSegmentedGroup(
        listOf(binding.cardOfflineAiModel.btnAiTierLite, binding.cardOfflineAiModel.btnAiTierStandard),
        binding.cardOfflineAiModel.aiTierToggleGroup.checkedButtonId,
        releaseBoxBg,
        cardStroke,
        textPrimary,
        accentSolidBg,
        Color.WHITE
    )

    binding.cardOfflineAiModel.btnDownloadAiModel.backgroundTintList = ColorStateList.valueOf(accentSolidBg)
    binding.cardFocusShield.btnEnableFocusShieldAccessibility.backgroundTintList = ColorStateList.valueOf(accentSolidBg)
    listOf(
        binding.cardFocusShield.btnManageFocusShieldPin,
        binding.cardFocusShield.btnToggleUninstallGuard,
        binding.cardFocusShield.btnPinCountdownWidgetSettings,
        binding.cardOfflineAiModel.btnLaunchFloatingTutor,
        binding.cardUpdates.btnCheckOtaUpdates,
        binding.cardUpdates.btnOemStoreUpdateSettings,
        binding.cardUpdates.btnGoogleAuth,
        binding.cardBackupStorage.btnViewCrashLog
    ).forEach { btn ->
        btn.backgroundTintList = ColorStateList.valueOf(releaseBoxBg)
        btn.setTextColor(accentText)
        btn.strokeColor = ColorStateList.valueOf(accentText)
    }
    binding.cardBackupStorage.btnExportBackup.backgroundTintList = ColorStateList.valueOf(accentSolidBg)
    binding.cardBackupStorage.btnResetAnalytics.backgroundTintList = ColorStateList.valueOf(releaseBoxBg)
    binding.cardOfflineAiModel.btnRemoveAiModel.backgroundTintList = ColorStateList.valueOf(releaseBoxBg)
    binding.cardUpdates.btnCheckUpdates.backgroundTintList = ColorStateList.valueOf(accentSolidBg)
    FloatingAiTutorService.refreshThemeIfRunning(this)
}

