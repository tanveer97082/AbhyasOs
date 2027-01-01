package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.button.MaterialButton
import kotlin.math.roundToInt

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.applyMediumLocalization() {
    val isEn = true
    val themeStr = themeLabel(AppPreferences.getThemeMode(this), isEn)
    val accentStr = accentLabel(AppPreferences.getCustomAccentHex(this), isEn)
    val scalePct = (AppPreferences.getUiScale(this) * 100f).roundToInt()

    val scope = OfflineClassContentManager.resolveSelectedClassScope(this)
    val classLabel = if (isEn) scope.displayLabelEn else scope.displayLabelHi
    val activeCount = scope.activeSubjects.size

    binding.tvSettingsTopTitle.text = if (isEn) "Settings" else "सेटिंग्स"

    // Section headers
    binding.tvCatProfile.text = if (isEn) "PROFILE & ACCOUNT" else "प्रोफ़ाइल व खाता"
    binding.tvCatAppearance.text = if (isEn) "APPEARANCE" else "थीम और दिखावट"
    binding.tvCatAdmin.text = "ADMIN CONTROLS & SYSTEM"
    binding.tvCatStudy.text = if (isEn) "STUDY & OFFLINE LIBRARY" else "अध्ययन और ऑफ़लाइन लाइब्रेरी"
    binding.tvCatAi.text = if (isEn) "AI TUTOR & OPENCODE" else "AI ट्यूटर व OpenCode"
    binding.tvCatExperience.text = if (isEn) "EXPERIENCE & FOCUS" else "पठन, रिमाइंडर और फ़ोकस"
    binding.tvCatUpdates.text = if (isEn) "APP & UPDATES" else "ऐप व अपडेट"

    // Appearance rows
    binding.cardAppearance.tvThemeTitle.text = if (isEn) "App Theme" else "ऐप थीम"
    binding.cardAppearance.tvThemeSub.text = themeStr
    binding.cardAppearance.tvAccentTitle.text = if (isEn) "Accent Color" else "एक्सेंट रंग"
    binding.cardAppearance.tvAccentSub.text = accentStr
    binding.cardAppearance.tvScaleTitle.text = if (isEn) "Text Size & Display Scale" else "टेक्स्ट साइज व स्क्रीन स्केल"
    binding.cardAppearance.tvScaleSub.text = "$scalePct%"

    // Study & Offline rows
    binding.cardStudyPrefs.tvClassTitle.text = if (isEn) "Class, Board & Subjects" else "कक्षा, बोर्ड व विषय"
    binding.cardStudyPrefs.tvClassSub.text = if (isEn) {
        "$classLabel · $activeCount active subjects"
    } else {
        "$classLabel · $activeCount सक्रिय विषय"
    }
    binding.cardStudyPrefs.tvMediumTitle.text = if (isEn) "Study Medium" else "अध्ययन माध्यम"
    binding.cardStudyPrefs.tvMediumSub.text = if (isEn) "English Medium" else "हिंदी माध्यम (Hindi Medium)"

    val evalMode = AppPreferences.getSubjectiveEvaluator(this)
    val aiStatus = OfflineAiTutorEngine.getStatus(this)
    val openCfg = OpenCodeAiClient.getConfig(this)
    binding.cardStudyPrefs.tvEvaluatorTitle.text = if (isEn) "2M / 5M Answer Evaluator" else "2M / 5M उत्तर मूल्यांकन"
    binding.cardStudyPrefs.tvEvaluatorSub.text = when {
        evalMode == "small_ai" && openCfg.isReady && openCfg.preferOnline ->
            if (isEn) "OpenCode Online AI (${openCfg.model})" else "OpenCode ऑनलाइन AI (${openCfg.model})"
        evalMode == "small_ai" && aiStatus.state == AiModelState.SMALL_MODEL_ACTIVE ->
            if (isEn) "On-Device Small AI (~${aiStatus.approxMb} MB)" else "ऑन-डिवाइस स्मॉल AI (~${aiStatus.approxMb} MB)"
        evalMode == "small_ai" ->
            if (isEn) "Small AI (Fallback: NCERT Rubric)" else "स्मॉल AI (फ़ॉलबैक: NCERT रुब्रिक)"
        else ->
            if (isEn) "NCERT Rubric (0 MB · Offline)" else "NCERT रुब्रिक (0 MB · ऑफ़लाइन)"
    }

    binding.cardStudyPrefs.tvOfflineTitle.text = if (isEn) "Offline Study Pack ($classLabel)" else "ऑफ़लाइन स्टडी पैक ($classLabel)"
    binding.cardStudyPrefs.tvStorageTitle.text = if (isEn) "Storage Management" else "स्टोरेज प्रबंधन"
    refreshOfflineAndStorageSummaryUi()

    // AI & OpenCode rows
    binding.cardOfflineAiModel.tvOpenCodeTitle.text = if (isEn) "OpenCode Online AI (API Key)" else "OpenCode ऑनलाइन AI (API Key)"
    binding.cardOfflineAiModel.tvOnlineClassTitle.text = if (isEn) "AI Online Class" else "AI ऑनलाइन क्लास"
    binding.cardOfflineAiModel.tvOnlineClassSub.text = if (isEn) {
        "Interactive full-AI study session with chapter context"
    } else {
        "अध्याय के साथ फुल AI आधारित ऑनलाइन क्लास व डाउट सत्र"
    }
    binding.cardOfflineAiModel.tvFloatingTitle.text = if (isEn) "Floating AI Tutor Bubble" else "फ्लोटिंग AI ट्यूटर बबल"
    binding.cardOfflineAiModel.tvFloatingSub.text = if (isEn) {
        "Draggable window over notes & PDFs"
    } else {
        "नोट्स व PDF के ऊपर फ्लोटिंग विंडो"
    }
    binding.cardOfflineAiModel.tvOfflineAiTitle.text = if (isEn) "Offline On-Device AI Model" else "ऑफ़लाइन AI मॉडल (ऑन-डिवाइस)"
    refreshOpenCodeUi()
    refreshOfflineAiModelUi()

    // Experience & Focus rows
    binding.cardReadingPrefs.tvKeepAwakeTitle.text = if (isEn) "Keep Screen Awake" else "पढ़ते समय स्क्रीन ऑन रखें"
    binding.cardReadingPrefs.tvKeepAwakeSub.text = if (isEn) "Prevent screen sleep in notes & tests" else "नोट्स और टेस्ट के दौरान स्क्रीन बंद न हो"
    binding.cardReadingPrefs.tvHapticTitle.text = if (isEn) "Haptic Feedback on MCQ" else "MCQ चुनने पर वाइब्रेशन"
    binding.cardReadingPrefs.tvHapticSub.text = if (isEn) "Light vibration when tapping options" else "विकल्प चुनने पर हल्का वाइब्रेशन"
    binding.cardReadingPrefs.tvRemindersTitle.text = if (isEn) "Study Reminders & Quiet Hours" else "अध्ययन रिमाइंडर व शांत समय"
    refreshRemindersSummaryUi()

    binding.cardReadingPrefs.tvFocusTitle.text = if (isEn) "Focus Shield (Reels & Shorts)" else "फ़ोकस शील्ड (Reels & Shorts)"
    binding.cardReadingPrefs.tvFocusSub.text = if (isEn) {
        "Distraction blocker · Unlock PIN · Widget"
    } else {
        "भटकाव ब्लॉकर · अनलॉक PIN · होम विजेट"
    }
    refreshFocusShieldUi()

    // Updates & Account rows
    val adminMode = isAdminSettingsMode()
    binding.cardUpdates.tvShareTitle.text = when {
        adminMode -> "Share App (APK)"
        isEn -> "Share Offline App (APK)"
        else -> "ऑफ़लाइन ऐप शेयर करें (APK)"
    }
    binding.cardUpdates.tvUpdatesTitle.text = if (isEn) "Check APK Update" else "APK अपडेट जाँचें"
    refreshGoogleAuthUi()
    refreshOemStoreUpdateButton()
    refreshProfileUi()
    applyAdminRoleVisibility()
    refreshAdminControlsUi()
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
    val scale = AppPreferences.getUiScale(this)

    val isLightTopBar = NativeThemePaletteResolver.isLightColorInt(topBarBg)
    val topBarInk = if (isLightTopBar) textPrimary else Color.WHITE

    SystemBarInsets.applySystemBarColors(
        window = window,
        statusBarColor = topBarBg,
        navigationBarColor = bg,
        lightStatusBars = isLightTopBar,
        lightNavigationBars = !dark
    )

    binding.settingsRoot.setBackgroundColor(bg)
    binding.settingsTopBar.setBackgroundColor(topBarBg)
    binding.btnSettingsBack.setTextColor(topBarInk)
    binding.tvSettingsTopTitle.setTextColor(topBarInk)

    // Section headers
    listOf(
        binding.tvCatProfile,
        binding.tvCatAppearance,
        binding.tvCatAdmin,
        binding.tvCatStudy,
        binding.tvCatAi,
        binding.tvCatExperience,
        binding.tvCatUpdates
    ).forEach { it.setTextColor(accentText) }

    // Cards
    listOf(
        binding.cardProfile.root,
        binding.cardAppearance.root,
        binding.cardAdminControls.root,
        binding.cardStudyPrefs.root,
        binding.cardOfflineAiModel.root,
        binding.cardReadingPrefs.root,
        binding.cardUpdates.root
    ).forEach { card ->
        card.setCardBackgroundColor(cardBg)
        card.strokeColor = cardStroke
    }

    // Hairline dividers
    listOf(
        binding.cardAppearance.divAppearance1,
        binding.cardAppearance.divAppearance2,
        binding.cardAdminControls.divAdmin1,
        binding.cardAdminControls.divAdmin2,
        binding.cardAdminControls.divAdmin3,
        binding.cardAdminControls.divAdminDemo,
        binding.cardAdminControls.divAdmin4,
        binding.cardAdminControls.divAdmin5,
        binding.cardAdminControls.divAdmin6,
        binding.cardStudyPrefs.divStudy1,
        binding.cardStudyPrefs.divStudy2,
        binding.cardStudyPrefs.divStudy3,
        binding.cardStudyPrefs.divStudy4,
        binding.cardOfflineAiModel.divAi1,
        binding.cardOfflineAiModel.divAi2,
        binding.cardOfflineAiModel.divAi3,
        binding.cardReadingPrefs.divReading1,
        binding.cardReadingPrefs.divReading2,
        binding.cardReadingPrefs.divReading3,
        binding.cardUpdates.divUpdates1,
        binding.cardUpdates.divUpdates2,
        binding.cardUpdates.divOemStore
    ).forEach { it.setBackgroundColor(cardStroke) }

    // Row primary titles (also respect user's display scale!)
    val titleSp = (14f * scale).coerceIn(12.5f, 17.5f)
    val subSp = (12f * scale).coerceIn(10.8f, 15f)
    listOf(
        binding.cardAppearance.tvThemeTitle,
        binding.cardAppearance.tvAccentTitle,
        binding.cardAppearance.tvScaleTitle,
        binding.cardAdminControls.tvAdminMasterTitle,
        binding.cardAdminControls.tvAdminBroadcastTitle,
        binding.cardAdminControls.tvAdminFlagsTitle,
        binding.cardAdminControls.tvAdminDemoTitle,
        binding.cardAdminControls.tvAdminOpenCodeTitle,
        binding.cardAdminControls.tvAdminBackupTitle,
        binding.cardAdminControls.tvAdminCacheTitle,
        binding.cardAdminControls.tvAdminDiagTitle,
        binding.cardStudyPrefs.tvClassTitle,
        binding.cardStudyPrefs.tvMediumTitle,
        binding.cardStudyPrefs.tvEvaluatorTitle,
        binding.cardStudyPrefs.tvOfflineTitle,
        binding.cardStudyPrefs.tvStorageTitle,
        binding.cardOfflineAiModel.tvOpenCodeTitle,
        binding.cardOfflineAiModel.tvOnlineClassTitle,
        binding.cardOfflineAiModel.tvFloatingTitle,
        binding.cardOfflineAiModel.tvOfflineAiTitle,
        binding.cardReadingPrefs.tvKeepAwakeTitle,
        binding.cardReadingPrefs.tvHapticTitle,
        binding.cardReadingPrefs.tvRemindersTitle,
        binding.cardReadingPrefs.tvFocusTitle,
        binding.cardUpdates.tvAuthTitle,
        binding.cardUpdates.tvShareTitle,
        binding.cardUpdates.tvUpdatesTitle,
        binding.cardUpdates.tvOemTitle,
        binding.cardUpdates.tvReleaseTitle,
        binding.cardProfile.tvProfileTitle,
        binding.cardProfile.tvClassBoardTitle,
        binding.cardProfile.tvGoogleAccountTitle,
        binding.cardProfile.tvSignOutTitle
    ).forEach { tv ->
        tv.setTextColor(textPrimary)
        if (tv !== binding.cardUpdates.tvReleaseTitle) {
            tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, titleSp)
        }
    }

    // Row subtitles + chevrons
    listOf(
        binding.cardAppearance.tvThemeSub,
        binding.cardAppearance.tvAccentSub,
        binding.cardAppearance.tvScaleSub,
        binding.cardAdminControls.tvAdminMasterSub,
        binding.cardAdminControls.tvAdminBroadcastSub,
        binding.cardAdminControls.tvAdminFlagsSub,
        binding.cardAdminControls.tvAdminDemoSub,
        binding.cardAdminControls.tvAdminOpenCodeSub,
        binding.cardAdminControls.tvAdminBackupSub,
        binding.cardAdminControls.tvAdminCacheSub,
        binding.cardAdminControls.tvAdminDiagSub,
        binding.cardStudyPrefs.tvClassSub,
        binding.cardStudyPrefs.tvMediumSub,
        binding.cardStudyPrefs.tvEvaluatorSub,
        binding.cardStudyPrefs.tvOfflineSub,
        binding.cardStudyPrefs.tvStorageSub,
        binding.cardOfflineAiModel.tvOpenCodeSub,
        binding.cardOfflineAiModel.tvOnlineClassSub,
        binding.cardOfflineAiModel.tvFloatingSub,
        binding.cardOfflineAiModel.tvOfflineAiSub,
        binding.cardReadingPrefs.tvKeepAwakeSub,
        binding.cardReadingPrefs.tvHapticSub,
        binding.cardReadingPrefs.tvRemindersSub,
        binding.cardReadingPrefs.tvFocusSub,
        binding.cardUpdates.tvGoogleAuthStatus,
        binding.cardUpdates.tvInstalledVersion,
        binding.cardUpdates.tvUpdateStatus,
        binding.cardUpdates.tvReleaseNotes,
        binding.cardUpdates.tvDownloadProgress,
        binding.cardProfile.tvProfileSub,
        binding.cardProfile.tvClassBoardSub,
        binding.cardProfile.tvGoogleAccountStatus,
        binding.cardProfile.tvSignOutSub
    ).forEach { tv ->
        tv.setTextColor(textSecondary)
        if (tv !== binding.cardUpdates.tvReleaseNotes && tv !== binding.cardUpdates.tvDownloadProgress) {
            tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, subSp)
        }
    }

    listOf(
        binding.cardAppearance.tvThemeChevron,
        binding.cardAppearance.tvAccentChevron,
        binding.cardAppearance.tvScaleChevron,
        binding.cardAdminControls.tvAdminMasterChevron,
        binding.cardAdminControls.tvAdminBroadcastChevron,
        binding.cardAdminControls.tvAdminFlagsChevron,
        binding.cardAdminControls.tvAdminDemoChevron,
        binding.cardAdminControls.tvAdminOpenCodeChevron,
        binding.cardAdminControls.tvAdminBackupChevron,
        binding.cardAdminControls.tvAdminCacheChevron,
        binding.cardAdminControls.tvAdminDiagChevron,
        binding.cardStudyPrefs.tvClassChevron,
        binding.cardStudyPrefs.tvMediumChevron,
        binding.cardStudyPrefs.tvEvaluatorChevron,
        binding.cardStudyPrefs.tvOfflineChevron,
        binding.cardStudyPrefs.tvStorageChevron,
        binding.cardOfflineAiModel.tvOpenCodeChevron,
        binding.cardOfflineAiModel.tvOnlineClassChevron,
        binding.cardOfflineAiModel.tvOfflineAiChevron,
        binding.cardReadingPrefs.tvRemindersChevron,
        binding.cardReadingPrefs.tvFocusChevron,
        binding.cardUpdates.tvAuthChevron,
        binding.cardUpdates.tvShareChevron,
        binding.cardUpdates.tvUpdatesChevron,
        binding.cardUpdates.tvOemChevron,
        binding.cardProfile.tvProfileChevron,
        binding.cardProfile.tvClassBoardChevron,
        binding.cardProfile.tvGoogleAccountChevron,
        binding.cardProfile.tvSignOutChevron
    ).forEach { it.setTextColor(textSecondary) }

    // Badges
    listOf(
        binding.cardAdminControls.tvAdminMasterBadge,
        binding.cardAdminControls.tvAdminDemoBadge,
        binding.cardAdminControls.tvAdminOpenCodeBadge,
        binding.cardStudyPrefs.tvOfflineStatusBadge,
        binding.cardOfflineAiModel.tvOpenCodeBadge,
        binding.cardOfflineAiModel.tvAiModelStatusBadge,
        binding.cardReadingPrefs.tvFocusShieldStatus,
        binding.cardUpdates.tvUpdateStatusBadge,
        binding.cardUpdates.tvReleaseSize
    ).forEach { it.setTextColor(accentText) }

    // Swatch dots for Theme & Accent
    val dp = resources.displayMetrics.density
    val activeDesc = NativeThemePaletteResolver.allThemeDescriptors()
        .firstOrNull { it.mode == AppPreferences.getThemeMode(this) }
    binding.cardAppearance.viewThemeSwatch.background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(activeDesc?.accentColor ?: accentText)
        setStroke((1.5f * dp).roundToInt().coerceAtLeast(1), cardStroke)
    }
    binding.cardAppearance.viewAccentSwatch.background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(accentText)
        setStroke((1.5f * dp).roundToInt().coerceAtLeast(1), cardStroke)
    }

    // Switches
    val trackCol = Color.argb(70, Color.red(accentText), Color.green(accentText), Color.blue(accentText))
    listOf(
        binding.cardOfflineAiModel.switchFloatingAiBubble,
        binding.cardReadingPrefs.switchKeepScreenAwake,
        binding.cardReadingPrefs.switchHapticFeedback
    ).forEach { toggle ->
        toggle.thumbTintList = ColorStateList.valueOf(accentText)
        toggle.trackTintList = ColorStateList.valueOf(trackCol)
    }

    // Release details box
    binding.cardUpdates.layoutReleaseDetails.setCardBackgroundColor(releaseBoxBg)
    binding.cardUpdates.layoutReleaseDetails.strokeColor = cardStroke
    binding.cardUpdates.btnDownloadInstallApk.backgroundTintList = ColorStateList.valueOf(accentSolidBg)
    binding.cardUpdates.btnDownloadInstallApk.setTextColor(palette.onAccentInk)

    FloatingAiTutorService.refreshThemeIfRunning(this)
}
