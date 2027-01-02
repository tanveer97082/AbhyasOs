package com.abhyasos.prep

import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlin.math.roundToInt


internal fun MainActivity.renderNotesSubjectsLanding() {
    val container = binding.notesSubjectsLanding.notesSubjectsGrid
    container.removeAllViews()
    val visible = visibleSubjectSummaries()
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    if (visible.isEmpty()) {
        val emptyInk = if (AppPreferences.isDarkThemeActive(this)) Color.WHITE else Color.parseColor("#111827")
        val dp = resources.displayMetrics.density
        container.addView(TextView(this).apply {
            text = if (isEn) "No subjects available" else "कोई विषय उपलब्ध नहीं है"
            setTextColor(emptyInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = (48 * dp).roundToInt() }
        })
        return
    }

    // Class ≤10 Science follows the official NCERT/BSEB pattern: one unified
    // Science book (Physics+Chemistry+Biology chapters together), not three
    // separate subject cards. Chapters keep a per-chapter subject tag.
    val scienceGroupSubs = visible.filter { sub ->
        val base = AppPreferences.baseSubjectIdOf(sub.id)
        val sfx = AppPreferences.classSuffixOf(sub.id)
        (base == "physics" || base == "chemistry" || base == "biology") && sfx in setOf("6", "7", "8", "9", "10")
    }
    val displayVisible: List<SubjectSummaryModel> = if (scienceGroupSubs.size > 1) {
        val out = mutableListOf<SubjectSummaryModel>()
        var scienceInserted = false
        visible.forEach { sub ->
            if (sub in scienceGroupSubs) {
                if (!scienceInserted) {
                    scienceInserted = true
                    out.add(
                        SubjectSummaryModel(
                            id = "__science__",
                            nameHindi = "विज्ञान",
                            nameEnglish = "Science",
                            shortCode = "SCI",
                            totalMarksLabel = if (isEn) "Class 10 · 80 Marks (BSEB/CBSE)" else "कक्षा 10 · 80 अंक (BSEB/CBSE)",
                            subtitleHindi = "विज्ञान",
                            units = scienceGroupSubs.flatMap { it.units },
                            chapterSummaries = scienceGroupSubs.flatMap { it.chapterSummaries }
                        )
                    )
                }
            } else {
                out.add(sub)
            }
        }
        out
    } else {
        visible
    }

    val pal = resolveNativeThemePalette()
    val dark = AppPreferences.isDarkThemeActive(this)
    val cardBg = pal.panelBg
    val cardStroke = pal.borderColor
    val primaryInk = pal.primaryInk
    val secondaryInk = pal.secondaryInk
    val accentInk = pal.accentColor
    val badgeBg = if (dark) Color.argb(38, Color.red(pal.accentColor), Color.green(pal.accentColor), Color.blue(pal.accentColor)) else Color.argb(24, Color.red(pal.brandSolid), Color.green(pal.brandSolid), Color.blue(pal.brandSolid))

    val dp = resources.displayMetrics.density
    val gap = (10 * dp).roundToInt()

    var i = 0
    while (i < displayVisible.size) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            isBaselineAligned = false
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = gap }
        }

        for (col in 0..1) {
            val sub = displayVisible.getOrNull(i + col)
            if (sub == null) {
                val spacer = View(this).apply {
                    layoutParams = LinearLayout.LayoutParams(0, 1, 1f).apply {
                        if (col == 1) marginStart = gap
                    }
                }
                row.addView(spacer)
                continue
            }

            val card = MaterialCardView(this).apply {
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f).apply {
                    if (col == 1) marginStart = gap
                }
                radius = 14 * dp
                cardElevation = 1.5f * dp
                strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                setCardBackgroundColor(cardBg)
                strokeColor = cardStroke
                isClickable = true
                isFocusable = true
                setOnClickListener {
                    runUiSafely("Open subject units") {
                        if (sub.id == "__science__") {
                            showScienceChapterPicker(scienceGroupSubs)
                        } else {
                            openSubjectUnitsBrowser(sub)
                        }
                    }
                }
            }

            val inner = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                val pad = (13 * dp).roundToInt()
                setPadding(pad, pad, pad, pad)
            }

            val codePill = TextView(this).apply {
                text = sub.shortCode
                setTextColor(accentInk)
                background = GradientDrawable().apply {
                    shape = GradientDrawable.RECTANGLE
                    cornerRadius = 999f * dp
                    setColor(badgeBg)
                }
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTypeface(null, Typeface.BOLD)
                setPadding((8 * dp).roundToInt(), (3 * dp).roundToInt(), (8 * dp).roundToInt(), (3 * dp).roundToInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
            }

            val isUrdu = (AppPreferences.baseSubjectIdOf(sub.id) == "urdu")
            val titleView = TextView(this).apply {
                text = when {
                    isUrdu -> if (isEn) "Urdu" else "उर्दू"
                    isEn -> sub.nameEnglish
                    else -> sub.nameHindi
                }
                setTextColor(primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                setTypeface(if (isUrdu) nastaliqTypeface() else null, Typeface.BOLD)
                maxLines = 2
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (8 * dp).roundToInt() }
            }

            val unitCount = sub.units.size
            val chCount = sub.chapterSummaries.size
            val metaView = TextView(this).apply {
                text = if (isEn) {
                    val unitWord = if (unitCount == 1) "Unit" else "Units"
                    val chWord = if (chCount == 1) "Chapter" else "Chapters"
                    "$unitCount $unitWord · $chCount $chWord"
                } else {
                    val unitWord = if (unitCount == 1) "इकाई" else "इकाइयाँ"
                    "$unitCount $unitWord · $chCount अध्याय"
                }
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (4 * dp).roundToInt() }
            }
            val a11yTitle = when {
                isUrdu -> if (isEn) "Urdu" else "उर्दू"
                isEn -> sub.nameEnglish
                else -> sub.nameHindi
            }
            card.contentDescription = "$a11yTitle · $unitCount units · $chCount chapters"

            val completedCount = if (sub.id == "__science__") {
                scienceGroupSubs.sumOf { ssub ->
                    AppPreferences.getCompletedChapterCountForSubject(
                        this,
                        ssub.id,
                        ssub.chapterSummaries.map { it.id }.toSet()
                    )
                }
            } else {
                AppPreferences.getCompletedChapterCountForSubject(
                    this,
                    sub.id,
                    sub.chapterSummaries.map { it.id }.toSet()
                )
            }
            val marksView = TextView(this).apply {
                val completeText = when {
                    completedCount <= 0 -> sub.totalMarksLabel
                    isUrdu -> "✓ $completedCount/${sub.chapterSummaries.size} مکمل"
                    isEn -> "✓ $completedCount/${sub.chapterSummaries.size} Complete"
                    else -> "✓ $completedCount/${sub.chapterSummaries.size} पूर्ण"
                }
                text = completeText
                setTextColor(
                    if (completedCount > 0) {
                        if (dark) Color.parseColor("#34D399") else Color.parseColor("#059669")
                    } else {
                        accentInk
                    }
                )
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTypeface(if (isUrdu) nastaliqTypeface() else null, Typeface.BOLD)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (4 * dp).roundToInt() }
            }

            inner.addView(codePill)
            inner.addView(titleView)
            inner.addView(metaView)
            inner.addView(marksView)
            card.addView(inner)
            row.addView(card)
        }
        container.addView(row)
        i += 2
    }
}


/**
 * Unified NCERT/BSEB Science chapter picker for Class ≤10: Physics,
 * Chemistry and Biology chapters in one list (one official Science book),
 * each chapter labelled with its subject tag above the chapter title.
 * Tapping a chapter opens the native notes reader for that chapter.
 */
internal fun MainActivity.showScienceChapterPicker(scienceSubs: List<SubjectSummaryModel>) {
    if (scienceSubs.isEmpty()) return
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val labels = ArrayList<String>()
    val targets = ArrayList<Pair<String, Int>>()
    scienceSubs.forEach { ss ->
        val base = AppPreferences.baseSubjectIdOf(ss.id)
        val tag = when (base) {
            "physics" -> if (isEn) "⚡ Physics" else "⚡ भौतिकी"
            "chemistry" -> if (isEn) "🧪 Chemistry" else "🧪 रसायन विज्ञान"
            "biology" -> if (isEn) "🧬 Biology" else "🧬 जीव विज्ञान"
            else -> if (isEn) ss.nameEnglish else ss.nameHindi
        }
        ss.chapterSummaries.forEach { ch ->
            val title = if (isEn) ch.titleEnglish.ifBlank { ch.titleHindi } else ch.titleHindi.ifBlank { ch.titleEnglish }
            labels.add("$tag · $title")
            targets.add(ss.id to ch.id)
        }
    }
    if (labels.isEmpty()) return
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Science — Chapters (NCERT)" else "विज्ञान — अध्याय (NCERT)")
        .setItems(labels.toTypedArray()) { _, which ->
            val target = targets.getOrNull(which) ?: return@setItems
            runUiSafely("Open science chapter") {
                loadSubject(target.first, target.second, switchToNotes = true)
            }
        }
        .setNegativeButton(if (isEn) "Close" else "बंद करें", null)
        .show()
}


internal fun formatUnitHeading(unit: UnitModel, isUrdu: Boolean, useEnglish: Boolean): String {
    val rawRoman = unit.roman.trim()
    if (isUrdu) {
        return if (rawRoman.isNotBlank()) "$rawRoman: ${unit.titleHindi}" else unit.titleHindi
    }
    if (useEnglish) {
        val title = unit.titleEnglish.ifBlank { unit.titleHindi }
        val normalizedRoman = when {
            rawRoman.isEmpty() -> ""
            rawRoman.startsWith("इकाई ") -> "Unit ${rawRoman.removePrefix("इकाई ").trim()}"
            rawRoman.startsWith("इकाई") -> "Unit ${rawRoman.removePrefix("इकाई").trim()}"
            rawRoman.startsWith("Unit", ignoreCase = true) ||
                rawRoman.startsWith("Section", ignoreCase = true) ||
                rawRoman.startsWith("Part", ignoreCase = true) ||
                rawRoman.startsWith("भाग") ||
                rawRoman.startsWith("खंड") -> rawRoman
            else -> "Unit $rawRoman"
        }
        return if (normalizedRoman.isNotBlank()) "$normalizedRoman: $title" else title
    }
    val normalizedRomanHi = when {
        rawRoman.isEmpty() -> ""
        rawRoman.startsWith("इकाई") ||
            rawRoman.startsWith("भाग") ||
            rawRoman.startsWith("खंड") ||
            rawRoman.startsWith("Unit", ignoreCase = true) ||
            rawRoman.startsWith("Section", ignoreCase = true) -> rawRoman
        else -> "इकाई $rawRoman"
    }
    return if (normalizedRomanHi.isNotBlank()) "$normalizedRomanHi: ${unit.titleHindi}" else unit.titleHindi
}


internal fun stripChapterNumberPrefix(chapterId: Int, title: String): String {
    val trimmed = title.trim()
    val prefix = "$chapterId."
    return if (trimmed.startsWith(prefix)) trimmed.removePrefix(prefix).trimStart() else trimmed
}


internal fun formatChapterTitleLabel(
    chapterId: Int,
    titleHindi: String,
    titleEnglish: String,
    isUrdu: Boolean,
    useEnglish: Boolean
): String = when {
    isUrdu -> "سبق $chapterId. ${stripChapterNumberPrefix(chapterId, titleHindi)}"
    useEnglish -> "Ch $chapterId. ${stripChapterNumberPrefix(chapterId, titleEnglish.ifBlank { titleHindi })}"
    else -> "अध्याय $chapterId. ${stripChapterNumberPrefix(chapterId, titleHindi)}"
}


internal fun MainActivity.openSubjectUnitsBrowser(summary: SubjectSummaryModel) {
    if (activeSubjectSummary?.id != summary.id || notesUnitBodyCacheSubjectId != summary.id) {
        notesUnitBodyCache.clear()
        notesUnitBodyCacheSubjectId = summary.id
    }
    activeSubjectSummary = summary
    if (activeSubject?.id != summary.id) {
        activeSubject = summary.toFullModel(emptyList())
    }
    customSelectedChapterIds.clear()
    selectedNotesTopicIds.clear()
    activeFocusedTopicsByChapter = emptyMap()
    showNotesLevel(NotesLevel.UNITS)
}


internal fun MainActivity.renderNotesUnitsBrowser() {
    val summary = activeSubjectSummary ?: return
    if (notesUnitBodyCacheSubjectId != summary.id) {
        notesUnitBodyCache.clear()
        notesUnitBodyCacheSubjectId = summary.id
    }
    notesBrowserDebugViewBuildCount = 0
    val container = binding.notesUnitsBrowser.notesUnitsContainer
    container.removeAllViews()

    val dark = AppPreferences.isDarkThemeActive(this)
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val isUrdu = (AppPreferences.baseSubjectIdOf(summary.id) == "urdu")
    val useEnglish = !isUrdu && (summary.id == "english" || (isEn && AppPreferences.supportsMediumToggle(summary.id)))

    binding.notesUnitsBrowser.tvNotesUnitsSubjectTitle.text = when {
        isUrdu -> if (isEn) "Urdu" else "उर्दू"
        useEnglish -> summary.nameEnglish
        else -> summary.nameHindi
    }

    val cardBg = if (dark) Color.parseColor("#0B0C0E") else Color.WHITE
    val cardStroke = if (dark) Color.parseColor("#222222") else ContextCompat.getColor(this, R.color.border_light)
    val dividerCol = if (dark) Color.parseColor("#1F2937") else ContextCompat.getColor(this, R.color.border_light)
    val primaryInk = if (dark) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary_light)
    val secondaryInk = if (dark) Color.parseColor("#9CA3AF") else ContextCompat.getColor(this, R.color.text_secondary_light)
    val accentInk = if (dark) Color.parseColor("#5EEAD4") else ContextCompat.getColor(this, R.color.brand_topbar)
    val accentSoftBg = if (dark) Color.parseColor("#072227") else Color.parseColor("#E8F3F6")
    val bodySurfaceBg = if (dark) Color.parseColor("#050608") else Color.parseColor("#F5F7F9")

    val dp = resources.displayMetrics.density

    if (summary.units.isNotEmpty()) {
        // Unit Header Row (toggleable accordion; defaults to first unit expanded)
        val savedExpanded = AppPreferences.getExpandedNotesUnits(this, summary.id)
        val expandedUnitIds = (savedExpanded ?: setOfNotNull(summary.units.firstOrNull()?.id)).toMutableSet()

        for (unit in summary.units) {
            val unitChapters = summary.chapterSummaries.filter { unit.chapterIds.contains(it.id) }

            val unitCard = MaterialCardView(this).apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (10 * dp).roundToInt() }
                radius = 14 * dp
                cardElevation = 0f
                strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                setCardBackgroundColor(cardBg)
                strokeColor = cardStroke
            }

            val cardBody = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
            }

            var isExpanded = expandedUnitIds.contains(unit.id)

            val headerRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                isClickable = true
                isFocusable = true
                val padH = (16 * dp).roundToInt()
                val padV = (14 * dp).roundToInt()
                setPadding(padH, padV, padH, padV)
            }

            val textCol = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }

            val unitTitle = TextView(this).apply {
                text = formatUnitHeading(unit, isUrdu = isUrdu, useEnglish = useEnglish)
                layoutDirection = if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
                setTextColor(primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                setTypeface(if (isUrdu) nastaliqTypeface() else null, Typeface.BOLD)
            }

            val unitDoneCount = unitChapters.count { AppPreferences.isChapterCompleted(this, summary.id, it.id) }
            val unitPct = if (unitChapters.isNotEmpty()) ((unitDoneCount * 100) / unitChapters.size) else 0
            val unitMeta = TextView(this).apply {
                val progTag = when {
                    isUrdu -> " · ✓ $unitDoneCount/${unitChapters.size} ($unitPct%)"
                    useEnglish -> " · $unitDoneCount/${unitChapters.size} done ($unitPct%)"
                    else -> " · $unitDoneCount/${unitChapters.size} पूर्ण ($unitPct%)"
                }
                text = if (useEnglish) {
                    val chWord = if (unitChapters.size == 1) "Chapter" else "Chapters"
                    "${unitChapters.size} $chWord · ${unit.bsebWeightage}$progTag"
                } else {
                    "${unitChapters.size} अध्याय · ${unit.bsebWeightage}$progTag"
                }
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.6f)
                setTypeface(if (isUrdu) nastaliqTypeface() else null, Typeface.NORMAL)
                setPadding(0, (3 * dp).roundToInt(), 0, 0)
            }

            textCol.addView(unitTitle)
            textCol.addView(unitMeta)

            val chevronView = TextView(this).apply {
                text = if (isExpanded) "▲" else "▼"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTypeface(null, Typeface.BOLD)
                setPadding((10 * dp).roundToInt(), 0, 0, 0)
            }

            headerRow.addView(textCol)
            headerRow.addView(chevronView)
            cardBody.addView(headerRow)

            val divider = View(this).apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    (1 * dp).roundToInt().coerceAtLeast(1)
                )
                setBackgroundColor(dividerCol)
                visibility = if (isExpanded) View.VISIBLE else View.GONE
            }
            cardBody.addView(divider)

            val cachedBody = notesUnitBodyCache[unit.id]
            val expandedBody = if (cachedBody != null) {
                (cachedBody.parent as? android.view.ViewGroup)?.removeView(cachedBody)
                cachedBody.apply {
                    visibility = if (isExpanded) View.VISIBLE else View.GONE
                }
            } else {
                LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setBackgroundColor(bodySurfaceBg)
                    val pH = (12 * dp).roundToInt()
                    val pV = (12 * dp).roundToInt()
                    setPadding(pH, pV, pH, pV)
                    visibility = if (isExpanded) View.VISIBLE else View.GONE
                }
            }
            notesBrowserDebugViewBuildCount += if (cachedBody != null) 8 else 9

            var bodyBuilt = cachedBody != null
            fun ensureExpandedBodyBuilt() {
                if (bodyBuilt) return
                bodyBuilt = true
                notesUnitBodyCache[unit.id] = expandedBody
                // Cap cache size to prevent unbounded View memory growth during navigation.
                if (notesUnitBodyCache.size > 20) {
                    val oldestKey = notesUnitBodyCache.keys.first()
                    notesUnitBodyCache.remove(oldestKey)
                }
                notesBrowserDebugViewBuildCount += 2 // fullUnitRow + btnFullUnit

            // Right-aligned 📖 Full Unit pill inside unit body
            val fullUnitRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.END
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (10 * dp).roundToInt() }
            }
            val btnFullUnit = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = if (useEnglish) "📖 Full Unit" else "📖 पूरी इकाई"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                setTextColor(accentInk)
                backgroundTintList = ColorStateList.valueOf(accentSoftBg)
                strokeColor = ColorStateList.valueOf(accentInk)
                cornerRadius = (20 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                minWidth = 0
                minimumWidth = 0
                val pH = (13 * dp).roundToInt()
                setPadding(pH, 0, pH, 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    (48 * dp).roundToInt()
                )
                contentDescription = if (useEnglish) "Open full unit notes" else "पूरी इकाई के नोट्स खोलें"
                setOnClickListener {
                    runUiSafely("Open unit notes") {
                        activeScope = ExportScope.UNIT
                        activeUnitId = unit.id
                        activeChapterId = unitChapters.firstOrNull()?.id ?: activeChapterId
                        openNotesReaderForCurrentSelection()
                    }
                }
            }
            fullUnitRow.addView(btnFullUnit)
            expandedBody.addView(fullUnitRow)

            val completeInk = if (dark) Color.parseColor("#34D399") else Color.parseColor("#047857")
            val completeBadgeBg = if (dark) Color.parseColor("#064E3B") else Color.parseColor("#DCFCE7")
            val completeRowBg = if (dark) Color.parseColor("#041F17") else Color.parseColor("#F0FDF4")

            for ((idx, ch) in unitChapters.withIndex()) {
                val isChDone = AppPreferences.isChapterCompleted(this, summary.id, ch.id)
                notesBrowserDebugViewBuildCount += if (isChDone) 8 else 7

                // Clean tappable Chapter Card with smooth staggered enter animation
                val chCard = MaterialCardView(this).apply {
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply {
                        if (idx < unitChapters.lastIndex) bottomMargin = (10 * dp).roundToInt()
                    }
                    radius = 14 * dp
                    cardElevation = 0f
                    strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                    setCardBackgroundColor(if (isChDone) completeRowBg else cardBg)
                    strokeColor = if (isChDone) completeInk else cardStroke
                    isClickable = true
                    isFocusable = true
                    setOnClickListener {
                        runUiSafely("Open chapter notes") {
                            activeScope = ExportScope.SINGLE
                            activeUnitId = unit.id
                            activeChapterId = ch.id
                            openNotesReaderForCurrentSelection()
                        }
                    }
                    alpha = 0f
                    translationY = 10 * dp
                    animate()
                        .alpha(1f)
                        .translationY(0f)
                        .setStartDelay((idx.coerceAtMost(8) * 28L))
                        .setDuration(220L)
                        .start()
                }

                val chCardInner = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    val pH = (13 * dp).roundToInt()
                    val pV = (12 * dp).roundToInt()
                    setPadding(pH, pV, pH, pV)
                }

                // TOP ROW: Full-width, unobstructed chapter title
                val chTitle = TextView(this).apply {
                    val prefix = if (isChDone) "✓ " else ""
                    text = prefix + formatChapterTitleLabel(
                        chapterId = ch.id,
                        titleHindi = ch.titleHindi,
                        titleEnglish = ch.titleEnglish,
                        isUrdu = isUrdu,
                        useEnglish = useEnglish
                    )
                    layoutDirection = if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
                    setTextColor(if (isChDone) completeInk else primaryInk)
                    setTypeface(if (isUrdu) nastaliqTypeface() else null, Typeface.BOLD)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.8f)
                    setLineSpacing(2 * dp, 1.0f)
                }
                chCardInner.addView(chTitle)

                if (isChDone) {
                    val badge = TextView(this).apply {
                        text = when {
                            isUrdu -> "✓ مکمل"
                            useEnglish -> "✓ Complete"
                            else -> "✓ पूर्ण"
                        }
                        setTextColor(completeInk)
                        background = GradientDrawable().apply {
                            shape = GradientDrawable.RECTANGLE
                            cornerRadius = 999f * dp
                            setColor(completeBadgeBg)
                        }
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                        setTypeface(null, Typeface.BOLD)
                        setPadding((9 * dp).roundToInt(), (3 * dp).roundToInt(), (9 * dp).roundToInt(), (3 * dp).roundToInt())
                        layoutParams = LinearLayout.LayoutParams(
                            LinearLayout.LayoutParams.WRAP_CONTENT,
                            LinearLayout.LayoutParams.WRAP_CONTENT
                        ).apply { topMargin = (6 * dp).roundToInt() }
                    }
                    chCardInner.addView(badge)
                }

                // Subtle divider between title & metadata row
                val chDivider = View(this).apply {
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        (1 * dp).roundToInt().coerceAtLeast(1)
                    ).apply {
                        topMargin = (10 * dp).roundToInt()
                        bottomMargin = (9 * dp).roundToInt()
                    }
                    setBackgroundColor(dividerCol)
                }
                chCardInner.addView(chDivider)

                // Subject indicator badge + Marks/weightage metadata row
                val metaRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    )
                }

                val (subBadgeLabel, subBadgeBg, subBadgeInk) = when (summary.id.lowercase()) {
                    "physics" -> Triple(
                        if (useEnglish) "● PHY" else "● भौतिकी",
                        Color.parseColor(if (dark) "#0C2D48" else "#E0F2FE"),
                        Color.parseColor(if (dark) "#7DD3FC" else "#0369A1")
                    )
                    "chemistry" -> Triple(
                        if (useEnglish) "● CHEM" else "● रसायन",
                        Color.parseColor(if (dark) "#241645" else "#EDE9FE"),
                        Color.parseColor(if (dark) "#DDD6FE" else "#6D28D9")
                    )
                    "biology" -> Triple(
                        if (useEnglish) "● BIO" else "● जीव",
                        Color.parseColor(if (dark) "#063529" else "#D1FAE5"),
                        Color.parseColor(if (dark) "#6EE7B7" else "#047857")
                    )
                    "mathematics" -> Triple(
                        if (useEnglish) "● MATH" else "● गणित",
                        Color.parseColor(if (dark) "#3B2606" else "#FEF3C7"),
                        Color.parseColor(if (dark) "#FDE68A" else "#B45309")
                    )
                    "english" -> Triple(
                        "● ENG",
                        Color.parseColor(if (dark) "#3F0D1D" else "#FFE4E6"),
                        Color.parseColor(if (dark) "#FECDD3" else "#BE123C")
                    )
                    "hindi" -> Triple(
                        if (useEnglish) "● HIN" else "● हिंदी",
                        Color.parseColor(if (dark) "#3D1808" else "#FFEDD5"),
                        Color.parseColor(if (dark) "#FED7AA" else "#C2410C")
                    )
                    "urdu" -> Triple(
                        "● اردو",
                        Color.parseColor(if (dark) "#062F2C" else "#CCFBF1"),
                        Color.parseColor(if (dark) "#99F6E4" else "#0F766E")
                    )
                    else -> Triple(
                        "● ${summary.shortCode}",
                        accentSoftBg,
                        accentInk
                    )
                }

                val subBadgeView = TextView(this).apply {
                    text = subBadgeLabel
                    setTextColor(subBadgeInk)
                    background = android.graphics.drawable.GradientDrawable().apply {
                        setColor(subBadgeBg)
                        cornerRadius = 6 * dp
                        setStroke((1 * dp).roundToInt().coerceAtLeast(1), subBadgeInk)
                    }
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.4f)
                    setTypeface(null, Typeface.BOLD)
                    setPadding((7 * dp).roundToInt(), (2 * dp).roundToInt(), (7 * dp).roundToInt(), (2 * dp).roundToInt())
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply { marginEnd = (8 * dp).roundToInt() }
                }
                metaRow.addView(subBadgeView)

                val marksText = if (ch.bsebMarksRange.isNotBlank()) "${ch.bsebMarksRange} · NCERT" else "NCERT"
                val marksPill = TextView(this).apply {
                    text = marksText
                    setTextColor(secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                    setTypeface(null, Typeface.BOLD)
                }
                metaRow.addView(marksPill)
                chCardInner.addView(metaRow)

                chCard.addView(chCardInner)
                expandedBody.addView(chCard)
            }
            android.util.Log.d(
                "NotesBrowserPerf",
                "unitBuild subject=${summary.id} unit=${unit.id} chapters=${unitChapters.size} totalViewsBuilt=$notesBrowserDebugViewBuildCount"
            )
            } // end ensureExpandedBodyBuilt

            if (isExpanded) ensureExpandedBodyBuilt()
            headerRow.setOnClickListener {
                isExpanded = !isExpanded
                val nextIds = (AppPreferences.getExpandedNotesUnits(this, summary.id) ?: expandedUnitIds).toMutableSet()
                if (isExpanded) {
                    nextIds.add(unit.id)
                    ensureExpandedBodyBuilt()
                } else {
                    nextIds.remove(unit.id)
                }
                AppPreferences.setExpandedNotesUnits(this, summary.id, nextIds)
                chevronView.text = if (isExpanded) "▲" else "▼"
                divider.visibility = if (isExpanded) View.VISIBLE else View.GONE
                expandedBody.visibility = if (isExpanded) View.VISIBLE else View.GONE
            }

            cardBody.addView(expandedBody)

            unitCard.addView(cardBody)
            container.addView(unitCard)
        }
        android.util.Log.d(
            "NotesBrowserPerf",
            "renderNotesUnitsBrowser subject=${summary.id} units=${summary.units.size} totalChapters=${summary.chapterSummaries.size} initialViewsBuilt=$notesBrowserDebugViewBuildCount"
        )
    } else {
        val completeInk = if (dark) Color.parseColor("#34D399") else Color.parseColor("#047857")
        val completeRowBg = if (dark) Color.parseColor("#041F17") else Color.parseColor("#F0FDF4")
        for (ch in summary.chapterSummaries) {
            val isChDone = AppPreferences.isChapterCompleted(this, summary.id, ch.id)
            val card = MaterialCardView(this).apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (8 * dp).roundToInt() }
                radius = 10 * dp
                cardElevation = 0f
                strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                setCardBackgroundColor(if (isChDone) completeRowBg else cardBg)
                strokeColor = if (isChDone) completeInk else cardStroke
                setOnClickListener {
                    runUiSafely("Open chapter notes") {
                        activeScope = ExportScope.SINGLE
                        activeChapterId = ch.id
                        activeUnitId = ch.unitId
                        openNotesReaderForCurrentSelection()
                    }
                }
            }
            val tv = TextView(this).apply {
                val doneSuffix = if (isChDone) {
                    when {
                        isUrdu -> "  ✓ مکمل"
                        useEnglish -> "  ✓ Complete"
                        else -> "  ✓ पूर्ण"
                    }
                } else ""
                val baseTitle = formatChapterTitleLabel(
                    chapterId = ch.id,
                    titleHindi = ch.titleHindi,
                    titleEnglish = ch.titleEnglish,
                    isUrdu = isUrdu,
                    useEnglish = useEnglish
                )
                text = "$baseTitle$doneSuffix"
                setTextColor(if (isChDone) completeInk else primaryInk)
                if (isChDone) setTypeface(null, Typeface.BOLD)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                val p = (12 * dp).roundToInt()
                setPadding(p, p, p, p)
            }
            card.addView(tv)
            container.addView(card)
        }
    }
}


internal fun MainActivity.openNotesReaderForCurrentSelection() {
    showNotesLevel(NotesLevel.READER)
    loadSelectedSubjectChapters()
}


private var nastaliqTypefaceCache: Typeface? = null

/**
 * Loads the bundled Noto Nastaliq Urdu font so Urdu study content renders in
 * Nastaliq nastaleeq style while the app chrome stays in its default language.
 */
internal fun MainActivity.nastaliqTypeface(): Typeface {
    return nastaliqTypefaceCache ?: run {
        val tf = runCatching {
            Typeface.createFromAsset(assets, "fonts/NotoNastaliqUrdu.woff2")
        }.getOrNull()
        nastaliqTypefaceCache = tf
        tf
    } ?: Typeface.DEFAULT
}


