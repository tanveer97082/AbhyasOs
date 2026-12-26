package com.bseb.revisionnotes

import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.Editable
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.CheckBox
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import com.bseb.revisionnotes.databinding.DialogSearchablePickerBinding
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import kotlin.math.roundToInt


internal fun MainActivity.showSearchableChapterUnitPicker(
    lockedSubject: Boolean = false,
    onApplyForPdf: (() -> Unit)? = null
) {
    val visible = visibleSubjectSummaries()
    if (visible.isEmpty()) return
    var workingSummary = activeSubjectSummary ?: visible.first()
    val workingSelection = linkedSetOf<Int>()
    workingSelection.addAll(selectedChapterIds(workingSummary))
    val workingTopics = linkedSetOf<String>()
    if (workingSummary.id == activeSubjectSummary?.id) {
        val prefix = "${workingSummary.id}:"
        workingTopics.addAll(selectedNotesTopicIds.filter { it.startsWith(prefix) })
    }
    val sheetExpandedUnits = linkedSetOf<String>()
    val sheetExpandedTopicChapters = linkedSetOf<Int>()
    if (activeUnitId.isNotBlank()) sheetExpandedUnits.add(activeUnitId)
    else workingSummary.units.firstOrNull()?.id?.let { sheetExpandedUnits.add(it) }

    val dialog = BottomSheetDialog(this)
    val pBind = DialogSearchablePickerBinding.inflate(layoutInflater)
    dialog.setContentView(pBind.root)

    val palette = resolveNativeThemePalette()
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val panelBg = palette.panelBg
    val inputBg = palette.inputBg
    val primaryInk = palette.primaryInk
    val secondaryInk = palette.secondaryInk
    val brandInk = palette.accentColor
    val brandSolid = palette.brandSolid
    val borderCol = palette.borderColor
    val highlightBg = palette.inputBg

    pBind.pickerRoot.setBackgroundColor(panelBg)
    pBind.tvPickerTitle.setTextColor(primaryInk)
    pBind.btnClosePicker.setTextColor(secondaryInk)
    pBind.etPickerSearch.setBackgroundColor(inputBg)
    pBind.etPickerSearch.setTextColor(primaryInk)
    pBind.etPickerSearch.setHintTextColor(secondaryInk)
    pBind.pickerFooterDivider.setBackgroundColor(borderCol)
    pBind.tvPickerSelectionSummary.setTextColor(secondaryInk)
    pBind.btnPickerSelectAll.setTextColor(brandInk)
    pBind.btnPickerSelectAll.strokeColor = ColorStateList.valueOf(brandInk)
    pBind.btnPickerApply.backgroundTintList = ColorStateList.valueOf(brandSolid)
    setSafeClickListener(pBind.btnClosePicker, "Close chapter selector") { dialog.dismiss() }

    val dp = resources.displayMetrics.density
    val padH = (8 * dp).roundToInt()

    pBind.pickerLockedSubjectBar.background = GradientDrawable().apply {
        cornerRadius = (10 * dp)
        setColor(inputBg)
        setStroke((1 * dp).roundToInt(), borderCol)
    }
    pBind.tvPickerLockedSubName.setTextColor(primaryInk)
    pBind.tvPickerLiveTopicsPill.setTextColor(brandInk)
    pBind.tvPickerLiveTopicsPill.background = GradientDrawable().apply {
        cornerRadius = (99 * dp)
        setColor(highlightBg)
        setStroke((1 * dp).roundToInt(), brandInk)
    }

    fun updateSummaryBar() {
        val total = workingSummary.chapterSummaries.size
        val selectedCount = workingSelection.size
        var effectiveTopicsCount = 0
        for (cid in workingSelection) {
            val chTopics = getTopicsForChapter(workingSummary.id, cid)
            val pickedInCh = chTopics.count { workingTopics.contains(it.optString("id")) }
            effectiveTopicsCount += if (pickedInCh > 0) pickedInCh else maxOf(1, chTopics.size)
        }
        pBind.tvPickerLiveTopicsPill.text = if (isEn) {
            "$effectiveTopicsCount Topics Selected"
        } else {
            "$effectiveTopicsCount टॉपिक चुने गए"
        }
        pBind.tvPickerSelectionSummary.text = if (isEn) {
            "$selectedCount / $total ch · $effectiveTopicsCount topics"
        } else {
            "$selectedCount / $total अध्याय · $effectiveTopicsCount टॉपिक"
        }
        pBind.btnPickerApply.text = when {
            onApplyForPdf != null -> if (isEn) "✓ Use in PDF Builder ($selectedCount)" else "✓ PDF में लागू ($selectedCount)"
            lockedSubject -> if (isEn) "📖 Start Focused Reading" else "📖 फोकस्ड रीडिंग शुरू करें"
            else -> if (isEn) "Open ($selectedCount)" else "खोलें ($selectedCount)"
        }
        pBind.btnPickerSelectAll.text = if (selectedCount >= total && total > 0) {
            if (isEn) "Clear" else "साफ़ करें"
        } else {
            if (isEn) "Full Book" else "पूरी पुस्तक"
        }
    }

    fun buildFocusedTopicsMapForSelection(summary: SubjectSummaryModel, chIds: Set<Int>, topicIds: Set<String>, useEn: Boolean): Map<Int, List<String>> {
        if (topicIds.isEmpty()) return emptyMap()
        val out = LinkedHashMap<Int, List<String>>()
        for (chId in chIds) {
            val topics = getTopicsForChapter(summary.id, chId)
            val matched = topics.mapNotNull { t ->
                val tid = t.optString("id")
                if (tid !in topicIds) return@mapNotNull null
                val code = t.optString("code")
                val title = if (useEn) t.optString("titleEn").ifBlank { t.optString("titleHi") }
                else t.optString("titleHi").ifBlank { t.optString("titleEn") }
                if (code.isNotBlank()) "$code $title" else title
            }
            if (matched.isNotEmpty()) out[chId] = matched
        }
        return out
    }

    fun appendChapterAndTopicsRows(
        ch: ChapterSummaryModel,
        query: String,
        isUrdu: Boolean,
        useEnglish: Boolean,
        indentDp: Int,
        rerender: () -> Unit
    ) {
        val isCheckedNow = workingSelection.contains(ch.id)
        val chTopics = getTopicsForChapter(workingSummary.id, ch.id)
        val matchingTopics = if (query.isEmpty()) chTopics else chTopics.filter { t ->
            t.optString("titleHi").lowercase().contains(query) ||
                t.optString("titleEn").lowercase().contains(query) ||
                t.optString("code").lowercase().contains(query)
        }
        val selectedTopicsForCh = chTopics.count { workingTopics.contains(it.optString("id")) }
        val isTopicsExpanded = sheetExpandedTopicChapters.contains(ch.id) || (query.isNotEmpty() && matchingTopics.isNotEmpty())

        val chRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((indentDp * dp).roundToInt(), (5 * dp).roundToInt(), padH, (5 * dp).roundToInt())
            setBackgroundColor(if (isCheckedNow) highlightBg else Color.TRANSPARENT)
        }
        val chCb = CheckBox(this).apply {
            isChecked = isCheckedNow
            buttonTintList = ColorStateList.valueOf(brandInk)
            setOnCheckedChangeListener { _, checked ->
                if (checked) {
                    workingSelection.add(ch.id)
                } else {
                    workingSelection.remove(ch.id)
                    chTopics.forEach { workingTopics.remove(it.optString("id")) }
                }
                updateSummaryBar()
                rerender()
            }
        }
        val chText = TextView(this).apply {
            text = formatChapterTitleLabel(
                chapterId = ch.id,
                titleHindi = ch.titleHindi,
                titleEnglish = ch.titleEnglish,
                isUrdu = isUrdu,
                useEnglish = useEnglish
            )
            layoutDirection = if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(if (isCheckedNow) brandInk else primaryInk)
            setTypeface(null, if (isCheckedNow) Typeface.BOLD else Typeface.NORMAL)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener {
                runUiSafely("Select chapter") {
                    activeSubjectSummary = workingSummary
                    activeChapterId = ch.id
                    activeUnitId = ch.unitId
                    activeScope = ExportScope.SINGLE
                    customSelectedChapterIds.clear()
                    val chTopicIdSet = chTopics.map { it.optString("id") }.toSet()
                    val keptTopics = workingTopics.filterTo(linkedSetOf()) { it in chTopicIdSet }
                    selectedNotesTopicIds.clear()
                    selectedNotesTopicIds.addAll(keptTopics)
                    activeFocusedTopicsByChapter = buildFocusedTopicsMapForSelection(
                        workingSummary,
                        setOf(ch.id),
                        selectedNotesTopicIds,
                        useEnglish
                    )
                    openNotesReaderForCurrentSelection()
                    dialog.dismiss()
                }
            }
        }
        chRow.addView(chCb)
        chRow.addView(chText)

        if (chTopics.isNotEmpty()) {
            val topicToggle = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = if (selectedTopicsForCh > 0) {
                    "${if (isTopicsExpanded) "▾" else "▸"} 🎯$selectedTopicsForCh"
                } else {
                    "${if (isTopicsExpanded) "▾" else "▸"} ${if (useEnglish) "Topics" else "टॉपिक"}(${chTopics.size})"
                }
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTextColor(if (selectedTopicsForCh > 0) brandInk else secondaryInk)
                strokeColor = ColorStateList.valueOf(if (selectedTopicsForCh > 0) brandInk else borderCol)
                cornerRadius = (8 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                minWidth = 0
                minimumWidth = 0
                val pHBtn = (7 * dp).roundToInt()
                setPadding(pHBtn, 0, pHBtn, 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    (28 * dp).roundToInt()
                ).apply { marginStart = (4 * dp).roundToInt() }
                setOnClickListener {
                    if (sheetExpandedTopicChapters.contains(ch.id)) sheetExpandedTopicChapters.remove(ch.id)
                    else sheetExpandedTopicChapters.add(ch.id)
                    rerender()
                }
            }
            chRow.addView(topicToggle)
        }
        pBind.pickerItemsContainer.addView(chRow)

        if (isTopicsExpanded && chTopics.isNotEmpty()) {
            val topicsToShow = if (matchingTopics.isNotEmpty()) matchingTopics else chTopics
            for (t in topicsToShow) {
                val tid = t.optString("id")
                val code = t.optString("code")
                val tTitle = if (useEnglish) t.optString("titleEn").ifBlank { t.optString("titleHi") }
                else t.optString("titleHi").ifBlank { t.optString("titleEn") }
                val tChecked = workingTopics.contains(tid)
                val tRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(((indentDp + 20) * dp).roundToInt(), (2 * dp).roundToInt(), padH, (2 * dp).roundToInt())
                    setBackgroundColor(if (tChecked) highlightBg else Color.TRANSPARENT)
                }
                val tCb = CheckBox(this).apply {
                    isChecked = tChecked
                    buttonTintList = ColorStateList.valueOf(brandInk)
                    scaleX = 0.88f
                    scaleY = 0.88f
                    setOnCheckedChangeListener { _, checked ->
                        if (checked) {
                            workingTopics.add(tid)
                            workingSelection.add(ch.id)
                        } else {
                            workingTopics.remove(tid)
                        }
                        updateSummaryBar()
                        rerender()
                    }
                }
                val tLabel = TextView(this).apply {
                    text = if (code.isNotBlank()) "$code $tTitle" else tTitle
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(if (tChecked) brandInk else secondaryInk)
                    setTypeface(null, if (tChecked) Typeface.BOLD else Typeface.NORMAL)
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    setOnClickListener { tCb.isChecked = !tCb.isChecked }
                }
                tRow.addView(tCb)
                tRow.addView(tLabel)
                pBind.pickerItemsContainer.addView(tRow)
            }
        }
    }

    fun renderPickerItems(rawQuery: String) {
        val prevScrollY = pBind.pickerItemsScroll.scrollY
        val query = rawQuery.trim().lowercase()
        val isUrdu = workingSummary.id == "urdu"
        val useEnglish = !isUrdu &&
            (workingSummary.id == "english" || (isEn && AppPreferences.supportsMediumToggle(workingSummary.id)))
        val lockedTitleName = when {
            isUrdu -> workingSummary.nameHindi
            useEnglish -> workingSummary.nameEnglish
            else -> workingSummary.nameHindi
        }
        pBind.tvPickerLockedSubName.text = lockedTitleName
        pBind.tvPickerTitle.text = when {
            onApplyForPdf != null -> "$lockedTitleName — ${if (isEn) "Select Chapters / Topics for PDF" else "PDF हेतु अध्याय / टॉपिक चुनें"}"
            lockedSubject -> "$lockedTitleName — ${if (isEn) "Custom Study" else "कस्टम अध्ययन"}"
            isUrdu -> "${workingSummary.nameHindi} — ابواب، اسباق اور موضوعات"
            useEnglish -> "${workingSummary.nameEnglish} — Units, Chapters & Topics"
            else -> "${workingSummary.nameHindi} — इकाई, अध्याय व NCERT टॉपिक"
        }
        pBind.etPickerSearch.hint = when {
            isUrdu -> "🔍 سبق، باب یا موضوع تلاش کریں..."
            useEnglish -> "🔍 Filter units, chapters, or NCERT topics..."
            else -> "🔍 इकाई, अध्याय या NCERT टॉपिक खोजें..."
        }
        pBind.pickerItemsContainer.removeAllViews()

        val chapters = workingSummary.chapterSummaries
        if (workingSummary.units.isNotEmpty()) {
            for (unit in workingSummary.units) {
                val unitChapters = chapters.filter { ch ->
                    if (!unit.chapterIds.contains(ch.id)) return@filter false
                    if (query.isEmpty()) return@filter true
                    val topicMatch = getTopicsForChapter(workingSummary.id, ch.id).any { t ->
                        t.optString("titleHi").lowercase().contains(query) ||
                            t.optString("titleEn").lowercase().contains(query) ||
                            t.optString("code").lowercase().contains(query)
                    }
                    topicMatch ||
                        ch.titleHindi.lowercase().contains(query) ||
                        ch.titleEnglish.lowercase().contains(query) ||
                        unit.titleHindi.lowercase().contains(query) ||
                        unit.titleEnglish.lowercase().contains(query) ||
                        "ch ${ch.id}".contains(query) ||
                        "${ch.id}".contains(query)
                }
                if (query.isNotEmpty() && unitChapters.isEmpty()) continue

                val allUnitIds = unit.chapterIds.filter { id -> chapters.any { it.id == id } }
                val allUnitSelected = allUnitIds.isNotEmpty() && allUnitIds.all { workingSelection.contains(it) }
                val isUnitExpanded = query.isNotEmpty() || sheetExpandedUnits.contains(unit.id)

                val unitRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(padH, (8 * dp).roundToInt(), padH, (8 * dp).roundToInt())
                    setBackgroundColor(if (allUnitSelected) highlightBg else Color.TRANSPARENT)
                }

                val unitCb = CheckBox(this).apply {
                    isChecked = allUnitSelected
                    buttonTintList = ColorStateList.valueOf(brandInk)
                    setOnCheckedChangeListener { _, checked ->
                        if (checked) {
                            workingSelection.addAll(allUnitIds)
                        } else {
                            workingSelection.removeAll(allUnitIds.toSet())
                            allUnitIds.forEach { cid ->
                                getTopicsForChapter(workingSummary.id, cid).forEach {
                                    workingTopics.remove(it.optString("id"))
                                }
                            }
                        }
                        updateSummaryBar()
                        renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                    }
                }

                val unitLabel = TextView(this).apply {
                    val heading = formatUnitHeading(unit, isUrdu = isUrdu, useEnglish = useEnglish)
                    text = if (isUrdu) {
                        "${if (isUnitExpanded) "▾" else "▸"} $heading (${unit.bsebWeightage})"
                    } else {
                        "${if (isUnitExpanded) "▾" else "▸"} $heading"
                    }
                    layoutDirection = if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTypeface(null, Typeface.BOLD)
                    setTextColor(brandInk)
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    setOnClickListener {
                        if (sheetExpandedUnits.contains(unit.id)) sheetExpandedUnits.remove(unit.id)
                        else sheetExpandedUnits.add(unit.id)
                        renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                    }
                }

                unitRow.addView(unitCb)
                unitRow.addView(unitLabel)
                pBind.pickerItemsContainer.addView(unitRow)

                if (isUnitExpanded) {
                    for (ch in unitChapters) {
                        appendChapterAndTopicsRows(ch, query, isUrdu, useEnglish, 20) {
                            renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                        }
                    }
                }
            }
        } else {
            for (ch in chapters) {
                val topicMatch = query.isNotEmpty() && getTopicsForChapter(workingSummary.id, ch.id).any { t ->
                    t.optString("titleHi").lowercase().contains(query) ||
                        t.optString("titleEn").lowercase().contains(query) ||
                        t.optString("code").lowercase().contains(query)
                }
                if (query.isNotEmpty() && !topicMatch && !ch.titleHindi.lowercase().contains(query) && !ch.titleEnglish.lowercase().contains(query)) {
                    continue
                }
                appendChapterAndTopicsRows(ch, query, isUrdu, useEnglish, 8) {
                    renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                }
            }
        }

        if (pBind.pickerItemsContainer.childCount == 0) {
            val empty = TextView(this).apply {
                text = if (isUrdu) "کوئی سبق نہیں ملا" else if (isEn) "No matching chapters or topics" else "कोई अध्याय या टॉपिक नहीं मिला"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setPadding(padH, padH, padH, padH)
            }
            pBind.pickerItemsContainer.addView(empty)
        }
        updateSummaryBar()
        if (prevScrollY > 0) {
            pBind.pickerItemsScroll.post { pBind.pickerItemsScroll.scrollY = prevScrollY }
        }
    }

    fun renderSubjectChips() {
        pBind.pickerSubjectChipsRow.removeAllViews()
        for (sub in visible) {
            val selected = sub.id == workingSummary.id
            val chip = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = when {
                    sub.id == "urdu" -> if (isEn) "Urdu" else "उर्दू"
                    isEn -> sub.nameEnglish
                    else -> sub.nameHindi
                }
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(if (selected) Color.WHITE else primaryInk)
                backgroundTintList = ColorStateList.valueOf(if (selected) brandSolid else inputBg)
                strokeColor = ColorStateList.valueOf(if (selected) brandSolid else borderCol)
                cornerRadius = (16 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                minWidth = 0
                minimumWidth = 0
                val pH = (11 * dp).roundToInt()
                setPadding(pH, 0, pH, 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    (32 * dp).roundToInt()
                ).apply { marginEnd = (6 * dp).roundToInt() }
                setOnClickListener {
                    if (sub.id != workingSummary.id) {
                        workingSummary = sub
                        workingSelection.clear()
                        workingTopics.clear()
                        sheetExpandedTopicChapters.clear()
                        sub.chapterSummaries.firstOrNull()?.id?.let { workingSelection.add(it) }
                        sheetExpandedUnits.clear()
                        sub.units.firstOrNull()?.id?.let { sheetExpandedUnits.add(it) }
                        renderSubjectChips()
                        renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                    }
                }
            }
            pBind.pickerSubjectChipsRow.addView(chip)
        }
    }

    setSafeClickListener(pBind.btnPickerSelectAll, "Select all or clear") {
        val allIds = workingSummary.chapterSummaries.map { it.id }
        if (workingSelection.size >= allIds.size && allIds.isNotEmpty()) {
            workingSelection.clear()
            workingTopics.clear()
        } else {
            workingSelection.clear()
            workingSelection.addAll(allIds)
        }
        renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
    }

    setSafeClickListener(pBind.btnPickerApply, "Apply chapter selection") {
        if (workingSelection.isEmpty()) {
            Toast.makeText(
                this,
                if (isEn) "Select at least one chapter." else "कम से कम एक अध्याय चुनें।",
                Toast.LENGTH_SHORT
            ).show()
            return@setSafeClickListener
        }
        activeSubjectSummary = workingSummary
        val allIds = workingSummary.chapterSummaries.map { it.id }
        when {
            workingSelection.size == 1 -> {
                val onlyId = workingSelection.first()
                val chSummary = workingSummary.chapterSummaries.firstOrNull { it.id == onlyId }
                activeScope = ExportScope.SINGLE
                activeChapterId = onlyId
                activeUnitId = chSummary?.unitId.orEmpty()
                customSelectedChapterIds.clear()
            }
            workingSelection.size >= allIds.size -> {
                activeScope = ExportScope.BOOK
                activeChapterId = allIds.firstOrNull() ?: 1
                customSelectedChapterIds.clear()
            }
            else -> {
                activeScope = ExportScope.CUSTOM
                customSelectedChapterIds.clear()
                customSelectedChapterIds.addAll(workingSelection)
                activeChapterId = workingSelection.first()
            }
        }
        val useEnglish = workingSummary.id != "urdu" &&
            (workingSummary.id == "english" || (isEn && AppPreferences.supportsMediumToggle(workingSummary.id)))
        selectedNotesTopicIds.clear()
        selectedNotesTopicIds.addAll(workingTopics)
        activeFocusedTopicsByChapter = buildFocusedTopicsMapForSelection(
            workingSummary,
            workingSelection,
            selectedNotesTopicIds,
            useEnglish
        )
        dialog.dismiss()
        if (onApplyForPdf != null) {
            onApplyForPdf.invoke()
        } else {
            openNotesReaderForCurrentSelection()
        }
    }

    if (lockedSubject) {
        pBind.pickerSubjectChipsScroll.visibility = View.GONE
        pBind.pickerLockedSubjectBar.visibility = View.VISIBLE
    } else {
        pBind.pickerLockedSubjectBar.visibility = View.GONE
        pBind.pickerSubjectChipsScroll.visibility = View.VISIBLE
        renderSubjectChips()
    }
    renderPickerItems("")
    pBind.etPickerSearch.addTextChangedListener(object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
            renderPickerItems(s?.toString().orEmpty())
        }
        override fun afterTextChanged(s: Editable?) = Unit
    })

    dialog.show()
}
