package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.text.Editable
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.view.animation.OvershootInterpolator
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.roundToInt


internal fun MainActivity.setupNotesNavigationAndUtilities() {
    setSafeClickListener(binding.notesUnitsBrowser.btnNotesBackToSubjects, "Back to subjects") {
        showNotesLevel(NotesLevel.SUBJECTS)
    }

    setSafeClickListener(binding.notesUnitsBrowser.btnOpenMultiChapterPicker, "Open Custom Study picker") {
        showSearchableChapterUnitPicker(lockedSubject = true)
    }

    setSafeClickListener(binding.notesUnitsBrowser.btnOpenFullBook, "Open Custom A4 PDF Builder") {
        showCustomPdfBuilderDialog()
    }

    setSafeClickListener(binding.notesReaderStage.btnNotesBackToUnits, "Back to units") {
        closeChapterSearchBar()
        showNotesLevel(NotesLevel.UNITS)
    }

    setSafeClickListener(binding.notesReaderStage.btnChapterUnitPicker, "Open chapter selector") {
        showSearchableChapterUnitPicker()
    }

    setSafeClickListener(binding.notesReaderStage.btnToggleFullScreen, "Toggle full-screen reading") {
        toggleFullScreenReadingMode(!isFullScreenReading)
    }

    setSafeClickListener(binding.notesReaderStage.btnExitFullScreen, "Exit full-screen reading") {
        toggleFullScreenReadingMode(false)
    }

    setSafeClickListener(binding.btnNotesModeA4, "Switch to A4 Chapter Notes") {
        setNotesMode(NotesMode.A4_NOTES)
    }

    setSafeClickListener(binding.btnNotesModeEbooks, "Switch to NCERT / BSEB E-Books") {
        setNotesMode(NotesMode.EBOOKS)
    }

    setSafeClickListener(binding.ebooksSubpageView.btnEbooksSubpageBack, "Back to E-Book subjects") {
        openEbooksSubjectSubpage(null)
    }

    listOf(
        binding.btnNotesQuickNotices,
        binding.notesUnitsBrowser.btnUnitsQuickNotices,
        binding.ebooksSubpageView.btnEbooksQuickNotices
    ).forEach { btn ->
        setSafeClickListener(btn, "Open Official Board Notices") {
            showOfficialBsebNoticesDrawer()
        }
    }
    listOf(
        binding.btnNotesQuickSettings,
        binding.ebooksSubpageView.btnEbooksQuickSettings
    ).forEach { btn ->
        setSafeClickListener(btn, "Open Settings") {
            openSettingsScreen()
        }
    }
    setSafeClickListener(binding.notesUnitsBrowser.btnUnitsQuickSettings, "Open Navigation Menu") {
        showNavigationDrawerDialog()
    }

    setSafeClickListener(binding.notesReaderStage.btnToggleReadingControls, "Toggle reading controls") {
        val showing = binding.notesReaderStage.notesReadingControlsBar.visibility == View.VISIBLE
        binding.notesReaderStage.notesReadingControlsBar.visibility = if (showing) View.GONE else View.VISIBLE
        syncQuickReadingControlsUi()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickFontMinus, "Decrease reading font size") {
        val next = (printState.fontSizePx - 0.5f).coerceIn(8.5f, 14.5f)
        printState = printState.copy(fontSizePx = next)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickFontPlus, "Increase reading font size") {
        val next = (printState.fontSizePx + 0.5f).coerceIn(8.5f, 14.5f)
        printState = printState.copy(fontSizePx = next)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickFontStyle, "Toggle Textbook or Kalam style") {
        val nextHand = !printState.useHandwrittenFont
        AppPreferences.setHandwrittenFontEnabled(this, nextHand)
        printState = printState.copy(useHandwrittenFont = nextHand)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickLineSpacing, "Cycle line spacing") {
        val nextLine = when {
            printState.lineHeight <= 1.3f -> 1.4f
            printState.lineHeight <= 1.5f -> 1.6f
            else -> 1.25f
        }
        printState = printState.copy(lineHeight = nextLine)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickPyqFilter, "Cycle PYQ filter") {
        val nextFilter = when (printState.pyqFilterMode) {
            PyqFilterMode.ALL -> PyqFilterMode.REPEATED_VVI
            PyqFilterMode.REPEATED_VVI -> PyqFilterMode.UNIQUE_ONLY
            PyqFilterMode.UNIQUE_ONLY -> PyqFilterMode.ALL
        }
        AppPreferences.setPyqFilterMode(this, nextFilter)
        printState = printState.copy(pyqFilterMode = nextFilter)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickSections, "Toggle reading sections") {
        showQuickSectionsPickerDialog()
    }

    val printAllowed = AppPreferences.isFeatureEnabledCached(this, "print_export")
    val quickPdfAllowed = AppPreferences.isFeatureEnabledCached(this, "quick_pdf_export")
    binding.notesReaderStage.btnOpenPrintStudio.visibility = if (printAllowed) View.VISIBLE else View.GONE
    binding.notesReaderStage.btnQuickDownloadPdf.visibility = if (quickPdfAllowed) View.VISIBLE else View.GONE

    setSafeClickListener(binding.notesReaderStage.btnOpenPrintStudio, "Open Print Studio") {
        if (!AppPreferences.isFeatureEnabledCached(this, "print_export")) return@setSafeClickListener
        showPrintStudioModal()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickDownloadPdf, "Download A4 PDF") {
        if (!AppPreferences.isFeatureEnabledCached(this, "quick_pdf_export")) return@setSafeClickListener
        runWhenNotesReady { triggerA4SaveExport() }
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickSharePdf, "Share Notes PDF") {
        runWhenNotesReady { triggerA4ShareExport() }
    }

    setSafeClickListener(binding.notesReaderStage.btnJumpTheory, "Open theory") {
        if (!isFinishing && !isDestroyed) {
            notesWebView?.evaluateJavascript("if (window.jumpToNotesSection) window.jumpToNotesSection('theory');", null)
        }
    }
    setSafeClickListener(binding.notesReaderStage.btnJumpTables, "Open tables and diagrams") {
        if (!isFinishing && !isDestroyed) {
            notesWebView?.evaluateJavascript("if (window.jumpToNotesSection) window.jumpToNotesSection('tables');", null)
        }
    }
    setSafeClickListener(binding.notesReaderStage.btnJumpPyqs, "Open previous questions") {
        if (!isFinishing && !isDestroyed) {
            notesWebView?.evaluateJavascript("if (window.jumpToNotesSection) window.jumpToNotesSection('pyqs');", null)
        }
    }

    setSafeClickListener(binding.notesReaderStage.btnToggleChapterSearch, "Search chapter") {
        val showing = binding.notesReaderStage.chapterSearchBar.visibility == View.VISIBLE
        if (showing) {
            closeChapterSearchBar()
        } else {
            binding.notesReaderStage.chapterSearchBar.visibility = View.VISIBLE
            binding.notesReaderStage.etChapterSearchInput.requestFocus()
            updateBackCallbackState()
        }
    }

    binding.notesReaderStage.btnToggleNotesToolsDrawer.visibility = View.GONE
    binding.notesReaderStage.notesToolsDrawer.visibility = View.GONE

    binding.notesReaderStage.etChapterSearchInput.addTextChangedListener(object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
            runInChapterSearch(s?.toString().orEmpty(), 0)
        }
        override fun afterTextChanged(s: Editable?) = Unit
    }.also { watcher ->
        chapterSearchTextWatcher = watcher
    })

    setSafeClickListener(binding.notesReaderStage.btnSearchPrev, "Find previous match") {
        runInChapterSearch(binding.notesReaderStage.etChapterSearchInput.text?.toString().orEmpty(), -1)
    }
    setSafeClickListener(binding.notesReaderStage.btnSearchNext, "Find next match") {
        runInChapterSearch(binding.notesReaderStage.etChapterSearchInput.text?.toString().orEmpty(), 1)
    }
    setSafeClickListener(binding.notesReaderStage.btnSearchClose, "Close chapter search") {
        closeChapterSearchBar()
    }

    binding.notesReaderStage.btnCompleteChapter.setOnClickListener {
        runUiSafely("Toggle chapter complete") {
            val sub = activeSubject ?: return@runUiSafely
            val ch = sub.chapters.firstOrNull { it.id == activeChapterId }
                ?: sub.chapters.firstOrNull()
                ?: return@runUiSafely
            val nowComplete = AppPreferences.toggleChapterCompleted(this, sub.id, ch.id)
            updateCompleteChapterButtonUi()
            if (dashboardWebViewReady && !isFinishing && !isDestroyed) {
                dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
            }
            val isEn = printState.studyMedium == StudyMedium.ENGLISH
            if (nowComplete) {
                showNativeCompletionPop(
                    label = if (isEn) "Chapter ${ch.id} Completed!" else "अध्याय ${ch.id} पूर्ण हुआ!",
                    anchorView = binding.notesReaderStage.btnCompleteChapter
                )
            } else {
                Toast.makeText(
                    this,
                    if (isEn) "Marked incomplete" else "अपूर्ण चिह्नित किया गया",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }

    binding.notesReaderStage.btnBookmarkChapter.setOnClickListener {
        runUiSafely("Bookmark chapter") {
            val sub = activeSubject ?: return@runUiSafely
            val ch = sub.chapters.firstOrNull { it.id == activeChapterId }
                ?: sub.chapters.firstOrNull()
                ?: return@runUiSafely
            val saved = AppPreferences.toggleChapterBookmark(
                context = this,
                subjectId = sub.id,
                subjectHindi = sub.nameHindi,
                chapterId = ch.id,
                chapterTitle = ch.titleHindi
            )
            updateBookmarkButtonUi()
            if (dashboardWebViewReady && !isFinishing && !isDestroyed) {
                dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
            }
            val isUrdu = AppPreferences.baseSubjectIdOf(sub.id) == "urdu"
            val useEnglish = !isUrdu &&
                (sub.id == "english" || (printState.studyMedium == StudyMedium.ENGLISH && AppPreferences.supportsMediumToggle(sub.id)))
            val chTitleForToast = if (useEnglish) ch.titleEnglish.ifBlank { ch.titleHindi } else ch.titleHindi
            Toast.makeText(
                this,
                if (saved) "Bookmarked: $chTitleForToast" else "Bookmark removed",
                Toast.LENGTH_SHORT
            ).show()
        }
    }
}


internal fun MainActivity.closeChapterSearchBar() {
    runUiSafely("Close chapter search") {
        binding.notesReaderStage.chapterSearchBar.visibility = View.GONE
        binding.notesReaderStage.etChapterSearchInput.setText("")
        binding.notesReaderStage.tvSearchMatchCount.text = ""
        if (!isFinishing && !isDestroyed) {
            notesWebView?.evaluateJavascript("if (window.clearNotesSearch) window.clearNotesSearch();", null)
        }
        updateBackCallbackState()
    }
}


internal fun MainActivity.runInChapterSearch(query: String, stepDir: Int) {
    runUiSafely("Search chapter") {
        val qJson = JSONObject.quote(query)
        val activeNotesWv = notesWebView
        if (activeNotesWv == null) {
            binding.notesReaderStage.tvSearchMatchCount.text = ""
            return@runUiSafely
        }
        activeNotesWv.evaluateJavascript(
            "window.searchInNotes ? window.searchInNotes($qJson, $stepDir) : '0/0';"
        ) { raw ->
            val cleaned = raw?.trim('"').orEmpty()
            binding.notesReaderStage.tvSearchMatchCount.text = if (query.isBlank()) "" else cleaned
        }
    }
}


/**
 * Official NCERT/BSEB pattern for Class ≤10 Science notes: one unified
 * Science book, so the reader header shows the book plus the chapter's
 * subject tag (Physics/Chemistry/Biology). Blank for other subjects.
 */
private fun sciencePartBookPrefix(subjectId: String, isUrdu: Boolean, useEnglish: Boolean): String {
    val base = AppPreferences.baseSubjectIdOf(subjectId)
    val sfx = AppPreferences.classSuffixOf(subjectId)
    if (sfx !in setOf("6", "7", "8", "9", "10")) return ""
    val tag = when (base) {
        "physics" -> if (useEnglish || isUrdu) "⚡ Physics" else "⚡ भौतिकी"
        "chemistry" -> if (useEnglish || isUrdu) "🧪 Chemistry" else "🧪 रसायन विज्ञान"
        "biology" -> if (useEnglish || isUrdu) "🧬 Biology" else "🧬 जीव विज्ञान"
        else -> return ""
    }
    val book = if (useEnglish || isUrdu) "Science" else "विज्ञान"
    return "$book · $tag"
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.updateChapterUnitPickerLabel() {
    val summary = activeSubjectSummary
    if (summary == null) {
        binding.notesReaderStage.tvActiveChapterUnitLabel.text = "Select Chapter"
        return
    }
    val chapterSummaries = summary.chapterSummaries
    val isUrdu = (AppPreferences.baseSubjectIdOf(summary.id) == "urdu")
    val useEnglish = !isUrdu &&
        (summary.id == "english" || (printState.studyMedium == StudyMedium.ENGLISH && AppPreferences.supportsMediumToggle(summary.id)))
    val label = when (activeScope) {
        ExportScope.BOOK -> when {
            isUrdu -> "${summary.nameHindi} · مکمل کتاب (${chapterSummaries.size})"
            useEnglish -> "${summary.nameEnglish} · Full Book (${chapterSummaries.size} Ch)"
            else -> "${summary.nameHindi} · पूरी पुस्तक (${chapterSummaries.size} अध्याय)"
        }
        ExportScope.CUSTOM -> {
            val count = customSelectedChapterIds.size.coerceAtLeast(1)
            val chWord = if (count == 1) "Chapter" else "Chapters"
            when {
                isUrdu -> "${summary.nameHindi} · $count منتخب اسباق"
                useEnglish -> "${summary.nameEnglish} · $count Selected $chWord"
                else -> "${summary.nameHindi} · $count चयनित अध्याय"
            }
        }
        ExportScope.UNIT -> {
            val u = summary.units.firstOrNull { it.id == activeUnitId } ?: summary.units.firstOrNull()
            if (u != null) {
                formatUnitHeading(u, isUrdu = isUrdu, useEnglish = useEnglish)
            } else {
                if (useEnglish) summary.nameEnglish else summary.nameHindi
            }
        }
        ExportScope.SINGLE -> {
            val ch = chapterSummaries.firstOrNull { it.id == activeChapterId }
                ?: chapterSummaries.firstOrNull()
            if (ch != null) {
                formatChapterTitleLabel(
                    chapterId = ch.id,
                    titleHindi = ch.titleHindi,
                    titleEnglish = ch.titleEnglish,
                    isUrdu = isUrdu,
                    useEnglish = useEnglish
                )
            } else {
                if (useEnglish) summary.nameEnglish else summary.nameHindi
            }
        }
    }
    val topicCount = activeFocusedTopicsByChapter.values.sumOf { it.size }
    val sciPrefix = if (activeScope == ExportScope.BOOK) "" else sciencePartBookPrefix(summary.id, isUrdu, useEnglish)
    val prefixedLabel = if (sciPrefix.isNotBlank()) "$sciPrefix · $label" else label
    val finalLabel = if (topicCount > 0) "$prefixedLabel · 🎯 $topicCount" else prefixedLabel
    binding.notesReaderStage.tvActiveChapterUnitLabel.text = finalLabel
    binding.notesReaderStage.tvActiveChapterUnitLabel.layoutDirection =
        if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
}


internal fun MainActivity.buildNativeSyncPayloadJson(): String {
    val hostActivity = this
    val signedIn = GoogleSignInManager.currentUser(hostActivity) != null
    val guestMode = !signedIn && (hostActivity.isPortalGuestMode || AppPreferences.isPortalGuestModeActive(hostActivity))
    val payload = JSONObject().apply {
        put("signedIn", signedIn)
        put("guestMode", guestMode)
        put("dark", AppPreferences.isDarkThemeActive(hostActivity))
        put("themeMode", AppPreferences.getResolvedThemeKey(hostActivity))
        put("accentColor", AppPreferences.getCustomAccentHex(hostActivity))
        put("uiScale", AppPreferences.getUiScale(hostActivity).toDouble())
        put("studyMedium", printState.studyMedium.prefValue)
        put("activeLanguageSubject", AppPreferences.getActiveLanguageSubject(hostActivity).prefValue)
        put("enabledSubjects", JSONArray(AppPreferences.getEnabledSubjectsJson(hostActivity)))
        put("floatingAiBubbleEnabled", AppPreferences.isFloatingAiBubbleEnabled(hostActivity))
        put("ttsSpeechRate", AppPreferences.getTtsSpeechRate(hostActivity).toDouble())
        put("deviceUuid", AppPreferences.getOrCreateDeviceUuid(hostActivity))
        put("studentName", AppPreferences.getStudentName(hostActivity))
        put("studentDistrict", AppPreferences.getStudentDistrict(hostActivity))
        put("goalCategory", AppPreferences.getGoalCategory(hostActivity))
        put("board", AppPreferences.getStudentBoard(hostActivity))
        put("classLevel", AppPreferences.getClassLevel(hostActivity))
        put("stream", AppPreferences.getStudentStream(hostActivity))
        put("targetTrackId", AppPreferences.getTargetTrackId(hostActivity))
        put("targetBoardScore", AppPreferences.getTargetBoardScore(hostActivity))
        put("dailyTargetGoal", AppPreferences.getDailyTargetGoal(hostActivity))
        put("officialNoticeAutofetchEligible", AppPreferences.isOfficialNoticeAutofetchEligible(hostActivity))
        put("featureControlsJson", AppPreferences.getFeatureControlsJson(hostActivity))
        put("firebaseConfigured", FirebaseCommunityStore.isConfigured(hostActivity))
    }
    return payload.toString()
}


internal fun MainActivity.pushNativeStateToWebView(view: WebView?) {
    if (view == null) return
    val jsDark = if (AppPreferences.isDarkThemeActive(this)) "true" else "false"
    val jsMed = JSONObject.quote(printState.studyMedium.prefValue)
    val jsLang = JSONObject.quote(AppPreferences.getActiveLanguageSubject(this).prefValue)
    val jsPayload = JSONObject.quote(buildNativeSyncPayloadJson())
    view.evaluateJavascript(
        "if (window.syncFromNative) { window.syncFromNative($jsPayload); } else { if (window.setAppTheme) window.setAppTheme($jsDark); if (window.setStudyMedium) window.setStudyMedium($jsMed); if (window.setActiveLanguageSubject) window.setActiveLanguageSubject($jsLang); }",
        null
    )
}


internal fun MainActivity.pushNativeStateToWebViews() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        if (dashboardWebViewReady) pushNativeStateToWebView(dashboardWebView)
        if (revisionWebViewReady) pushNativeStateToWebView(revisionWebView)
        if (testsWebViewReady) pushNativeStateToWebView(testsWebView)
    }
}


internal fun MainActivity.updateBookmarkButtonUi() {
    val summary = activeSubjectSummary ?: return
    val bookmarked = AppPreferences.isChapterBookmarked(this, summary.id, activeChapterId)
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val dark = AppPreferences.isDarkThemeActive(this)
    val accent = if (dark) Color.parseColor("#F59E0B") else Color.parseColor("#B45309")
    val primaryInk = if (dark) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary_light)
    val border = if (dark) Color.parseColor("#222222") else ContextCompat.getColor(this, R.color.border_light)

    binding.notesReaderStage.btnBookmarkChapter.text = when {
        bookmarked && isEn -> "★ Bookmarked"
        bookmarked -> "★ सेव किया गया"
        isEn -> "☆ Bookmark"
        else -> "☆ बुकमार्क"
    }
    binding.notesReaderStage.btnBookmarkChapter.setTextColor(if (bookmarked) accent else primaryInk)
    binding.notesReaderStage.btnBookmarkChapter.strokeColor = ColorStateList.valueOf(if (bookmarked) accent else border)
}


internal fun MainActivity.updateCompleteChapterButtonUi() {
    val summary = activeSubjectSummary ?: return
    val completed = AppPreferences.isChapterCompleted(this, summary.id, activeChapterId)
    val isUrdu = (AppPreferences.baseSubjectIdOf(summary.id) == "urdu")
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val dark = AppPreferences.isDarkThemeActive(this)
    val completeInk = if (dark) Color.parseColor("#6EE7B7") else Color.parseColor("#047857")
    val completeStroke = Color.parseColor("#10B981")
    val completeBg = if (dark) Color.parseColor("#064E3B") else Color.parseColor("#ECFDF5")
    val primaryInk = if (dark) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary_light)
    val border = if (dark) Color.parseColor("#222222") else ContextCompat.getColor(this, R.color.border_light)

    binding.notesReaderStage.btnCompleteChapter.text = when {
        completed && isUrdu -> "✓ مکمل"
        completed && isEn -> "✓ Complete"
        completed -> "✓ पूर्ण"
        isUrdu -> "○ مکمل کریں"
        isEn -> "○ Mark Complete"
        else -> "○ पूर्ण करें"
    }
    binding.notesReaderStage.btnCompleteChapter.setTextColor(if (completed) completeInk else primaryInk)
    binding.notesReaderStage.btnCompleteChapter.strokeColor = ColorStateList.valueOf(if (completed) completeStroke else border)
    binding.notesReaderStage.btnCompleteChapter.backgroundTintList = ColorStateList.valueOf(
        if (completed) completeBg else Color.TRANSPARENT
    )
}


internal fun MainActivity.showNativeCompletionPop(label: String, anchorView: View? = null) {
    runUiSafely("Completion animation") {
        val dp = resources.displayMetrics.density
        anchorView?.let { v ->
            v.performHapticFeedback(
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    HapticFeedbackConstants.CONFIRM
                } else {
                    HapticFeedbackConstants.VIRTUAL_KEY
                }
            )
            v.animate().cancel()
            v.scaleX = 0.86f
            v.scaleY = 0.86f
            v.animate()
                .scaleX(1.08f)
                .scaleY(1.08f)
                .setDuration(150L)
                .setInterpolator(OvershootInterpolator(2.4f))
                .withEndAction {
                    v.animate().scaleX(1f).scaleY(1f).setDuration(130L).start()
                }
                .start()
        }

        val rootGroup = window.decorView as? ViewGroup ?: return@runUiSafely
        activeCompletionPopView?.let { old ->
            rootGroup.removeView(old)
            activeCompletionPopView = null
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            val pH = (16 * dp).roundToInt()
            val pV = (10 * dp).roundToInt()
            setPadding(pH, pV, pH, pV)
            elevation = 10 * dp
            background = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = 999 * dp
                setColor(Color.parseColor("#065F46"))
                setStroke((1.5f * dp).roundToInt().coerceAtLeast(1), Color.parseColor("#34D399"))
            }
        }

        val badge = TextView(this).apply {
            text = "✓"
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTypeface(null, Typeface.BOLD)
            val size = (26 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(size, size).apply {
                marginEnd = (10 * dp).roundToInt()
            }
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#10B981"))
            }
            scaleX = 0.4f
            scaleY = 0.4f
        }

        val textView = TextView(this).apply {
            text = label
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTypeface(null, Typeface.BOLD)
        }

        card.addView(badge)
        card.addView(textView)

        val lp = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
        ).apply {
            bottomMargin = (92 * dp).roundToInt()
        }

        card.alpha = 0f
        card.scaleX = 0.72f
        card.scaleY = 0.72f
        card.translationY = 24 * dp
        rootGroup.addView(card, lp)
        activeCompletionPopView = card

        card.animate()
            .alpha(1f)
            .scaleX(1f)
            .scaleY(1f)
            .translationY(0f)
            .setDuration(260L)
            .setInterpolator(OvershootInterpolator(2.0f))
            .start()

        badge.animate()
            .scaleX(1f)
            .scaleY(1f)
            .setStartDelay(70L)
            .setDuration(240L)
            .setInterpolator(OvershootInterpolator(2.6f))
            .start()

        card.postDelayed({
            if (activeCompletionPopView === card && !isFinishing && !isDestroyed) {
                card.animate()
                    .alpha(0f)
                    .scaleX(0.9f)
                    .scaleY(0.9f)
                    .translationY(14 * dp)
                    .setDuration(220L)
                    .withEndAction {
                        rootGroup.removeView(card)
                        if (activeCompletionPopView === card) activeCompletionPopView = null
                    }
                    .start()
            }
        }, 1350L)
    }
}
