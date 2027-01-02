package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.CheckBox
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import org.json.JSONObject
import kotlin.math.roundToInt


internal fun MainActivity.loadTopicTaxonomyJson(): JSONObject? {
    cachedTopicTaxonomyJson?.let { return it }
    return runCatching {
        val offlineTax = OfflineClassContentManager.offlineFileFor(this, "topic_taxonomy.json")
        val raw = if (offlineTax != null && offlineTax.isFile && offlineTax.length() > 20L) {
            offlineTax.readText(Charsets.UTF_8)
        } else {
            this.assets.open("notes_data/topic_taxonomy.json").use { it.readBytes().toString(Charsets.UTF_8) }
        }
        JSONObject(raw).also { cachedTopicTaxonomyJson = it }
    }.getOrNull()
}


internal fun MainActivity.getTopicsForChapter(subjectId: String, chapterId: Int): List<JSONObject> {
    val root = loadTopicTaxonomyJson() ?: return emptyList()
    val subObj = root.optJSONObject(subjectId) ?: return emptyList()
    val arr = subObj.optJSONArray(chapterId.toString()) ?: return emptyList()
    val out = ArrayList<JSONObject>(arr.length())
    for (i in 0 until arr.length()) {
        arr.optJSONObject(i)?.let { out.add(it) }
    }
    return out
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.showCustomPdfBuilderDialog(initialScopeMode: String = "book") {
    val hostActivity = this
    val summary = activeSubjectSummary ?: return
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val isUrdu = AppPreferences.baseSubjectIdOf(summary.id) == "urdu"
    val useEnSub = !isUrdu && (summary.id == "english" || (isEn && AppPreferences.supportsMediumToggle(summary.id)))
    val subName = when {
        isUrdu -> summary.nameHindi
        useEnSub -> summary.nameEnglish
        else -> summary.nameHindi
    }

    val palette = resolveNativeThemePalette()
    val panelBg = palette.panelBg
    val cardBg = palette.inputBg
    val primaryInk = palette.primaryInk
    val secondaryInk = palette.secondaryInk
    val brandInk = palette.accentColor
    val brandSolid = palette.brandSolid
    val borderCol = palette.borderColor
    val softBg = palette.inputBg
    val dp = resources.displayMetrics.density
    fun d(v: Int): Int = (v * dp).roundToInt()

    var scopeMode = initialScopeMode
    val selectedUnitIds = linkedSetOf<String>()
    summary.units.firstOrNull()?.id?.let { selectedUnitIds.add(it) }

    var incTheory = printState.includeTheory
    var incTables = printState.includeTables
    var incDiagrams = printState.includeDiagrams
    var incSolved = printState.includeSolvedExamples
    var incBoardVvi = printState.includeVvi || printState.includeShortPyqs || printState.includeLongPyqs
    var incMcqs = printState.includeObjectivePyqs
    var incAnswerKeyAtEnd = !printState.hideAnswers
    var orientLandscape = printState.isLandscape
    var colCount = if (printState.columnCount >= 2) 2 else 1
    var inkBw = printState.inkMode == InkMode.PURE_BW

    val dialog = BottomSheetDialog(this)

    val root = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(panelBg)
    }

    // Header
    val header = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(d(16), d(14), d(12), d(10))
    }
    val titleCol = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    val tvTitle = TextView(this).apply {
        text = if (isEn) "📄 Custom A4 PDF Builder" else "📄 कस्टम A4 PDF स्टूडियो"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setTypeface(null, Typeface.BOLD)
        setTextColor(primaryInk)
    }
    val tvSub = TextView(this).apply {
        val chCount = summary.chapterSummaries.size
        text = "$subName · $chCount ${if (isEn) if (chCount == 1) "Chapter" else "Chapters" else "अध्याय"}"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTextColor(secondaryInk)
    }
    titleCol.addView(tvTitle)
    titleCol.addView(tvSub)
    val btnClose = TextView(this).apply {
        text = "✕"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
        setTypeface(null, Typeface.BOLD)
        setTextColor(secondaryInk)
        gravity = Gravity.CENTER
        layoutParams = LinearLayout.LayoutParams(d(36), d(36))
        setOnClickListener { dialog.dismiss() }
    }
    header.addView(titleCol)
    header.addView(btnClose)
    root.addView(header)

    root.addView(View(this).apply {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, d(1))
        setBackgroundColor(borderCol)
    })

    // Scrollable Body
    val scrollView = ScrollView(this).apply {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, d(420))
        isFillViewport = true
    }
    val body = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(d(16), d(12), d(16), d(14))
    }
    scrollView.addView(body)
    root.addView(scrollView)

    root.addView(View(this).apply {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, d(1))
        setBackgroundColor(borderCol)
    })

    // Footer Actions
    val footer = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        setPadding(d(14), d(10), d(14), d(14))
    }
    val btnGenerateDownload = MaterialButton(this).apply {
        text = if (isEn) "📥 Generate & Download A4 PDF" else "📥 A4 PDF बनाएँ व डाउनलोड करें"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
        setTypeface(null, Typeface.BOLD)
        setTextColor(Color.WHITE)
        backgroundTintList = ColorStateList.valueOf(brandSolid)
        cornerRadius = d(10)
        insetTop = 0
        insetBottom = 0
        minWidth = 0
        setPadding(d(10), 0, d(10), 0)
        maxLines = 1
        contentDescription = if (isEn) "Generate and download A4 PDF" else "A4 PDF बनाएं और डाउनलोड करें"
        layoutParams = LinearLayout.LayoutParams(0, d(42), 1.45f).apply { marginEnd = d(8) }
    }
    val btnSharePdf = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "📤 Share PDF" else "📤 PDF शेयर"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
        setTypeface(null, Typeface.BOLD)
        setTextColor(brandInk)
        strokeColor = ColorStateList.valueOf(brandInk)
        cornerRadius = d(10)
        insetTop = 0
        insetBottom = 0
        minWidth = 0
        setPadding(d(10), 0, d(10), 0)
        maxLines = 1
        contentDescription = if (isEn) "Share notes PDF" else "नोट्स PDF शेयर करें"
        layoutParams = LinearLayout.LayoutParams(0, d(42), 0.9f)
    }
    footer.addView(btnGenerateDownload)
    footer.addView(btnSharePdf)
    root.addView(footer)

    fun makeCardBg(selected: Boolean): GradientDrawable = GradientDrawable().apply {
        cornerRadius = d(10).toFloat()
        setColor(if (selected) softBg else cardBg)
        setStroke(d(1), if (selected) brandInk else borderCol)
    }

    fun makeTogglePill(label: String, active: Boolean, weight: Float, onClick: () -> Unit): MaterialButton =
        MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
            setTypeface(null, Typeface.BOLD)
            setTextColor(if (active) Color.WHITE else primaryInk)
            backgroundTintList = ColorStateList.valueOf(if (active) brandSolid else cardBg)
            strokeColor = ColorStateList.valueOf(if (active) brandSolid else borderCol)
            cornerRadius = d(9)
            insetTop = 0
            insetBottom = 0
            minWidth = 0
            minimumWidth = 0
            maxLines = 1
            setPadding(d(8), 0, d(8), 0)
            layoutParams = LinearLayout.LayoutParams(0, d(36), weight).apply { marginEnd = d(6) }
            setOnClickListener { onClick() }
        }

    fun addSectionHeading(label: String, badgeText: String? = null) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = d(10); bottomMargin = d(6) }
        }
        val tv = TextView(this).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
            setTypeface(null, Typeface.BOLD)
            setTextColor(secondaryInk)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        row.addView(tv)
        if (!badgeText.isNullOrBlank()) {
            val badge = TextView(this).apply {
                text = badgeText
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTypeface(null, Typeface.BOLD)
                setTextColor(brandInk)
                background = GradientDrawable().apply {
                    cornerRadius = d(99).toFloat()
                    setColor(softBg)
                }
                setPadding(d(8), d(2), d(8), d(2))
            }
            row.addView(badge)
        }
        body.addView(row)
    }

    fun renderBuilderBody() {
        val prevY = scrollView.scrollY
        body.removeAllViews()

        // 1. Content Scope
        addSectionHeading(if (isEn) "1. Content Scope" else "1. सामग्री का दायरा")
        val scopeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        }
        scopeRow.addView(makeTogglePill(if (isEn) "📚 Full Book" else "📚 पूरी पुस्तक", scopeMode == "book", 1f) {
            scopeMode = "book"
            renderBuilderBody()
        })
        scopeRow.addView(makeTogglePill(if (isEn) "📑 Unit(s)" else "📑 इकाई", scopeMode == "units", 0.9f) {
            scopeMode = "units"
            if (selectedUnitIds.isEmpty()) summary.units.firstOrNull()?.id?.let { selectedUnitIds.add(it) }
            renderBuilderBody()
        })
        scopeRow.addView(makeTogglePill(if (isEn) "🎯 Chapters" else "🎯 अध्याय", scopeMode == "custom", 1f) {
            scopeMode = "custom"
            renderBuilderBody()
        }.apply {
            (layoutParams as LinearLayout.LayoutParams).marginEnd = 0
        })
        body.addView(scopeRow)

        if (scopeMode == "units") {
            val unitBox = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = makeCardBg(false)
                setPadding(d(8), d(6), d(8), d(6))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = d(8) }
            }
            for (u in summary.units) {
                val isCheckedU = selectedUnitIds.contains(u.id)
                val uTitle = formatUnitHeading(u, isUrdu = isUrdu, useEnglish = useEnSub)
                val uRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(d(4), d(3), d(4), d(3))
                }
                val cb = CheckBox(this).apply {
                    isChecked = isCheckedU
                    contentDescription = uTitle
                    buttonTintList = ColorStateList.valueOf(brandInk)
                    setOnCheckedChangeListener { _, checked ->
                        if (checked) selectedUnitIds.add(u.id) else selectedUnitIds.remove(u.id)
                        renderBuilderBody()
                    }
                }
                val lbl = TextView(this).apply {
                    text = "$uTitle (${u.chapterIds.size} ${if (isEn) "Ch" else "अध्याय"})"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(if (isCheckedU) brandInk else primaryInk)
                    setTypeface(null, if (isCheckedU) Typeface.BOLD else Typeface.NORMAL)
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    setOnClickListener { cb.isChecked = !cb.isChecked }
                }
                uRow.addView(cb)
                uRow.addView(lbl)
                unitBox.addView(uRow)
            }
            body.addView(unitBox)
        } else if (scopeMode == "custom") {
            val curPickedCh = selectedChapterIds(summary).size
            val curPickedTopics = selectedNotesTopicIds.count { it.startsWith("${summary.id}:") }
            val customCard = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = makeCardBg(true)
                setPadding(d(12), d(10), d(10), d(10))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = d(8) }
            }
            val infoTv = TextView(this).apply {
                val topicPart = if (curPickedTopics > 0) " · $curPickedTopics ${if (isEn) if (curPickedTopics == 1) "Topic" else "Topics" else "टॉपिक"}" else ""
                val chLabel = if (isEn) if (curPickedCh == 1) "Chapter" else "Chapters" else "अध्याय"
                text = "$curPickedCh $chLabel$topicPart\n$subName"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(primaryInk)
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val pickBtn = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = if (isEn) "✏️ Pick Topics" else "✏️ अध्याय चुनें"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                setTextColor(brandInk)
                strokeColor = ColorStateList.valueOf(brandInk)
                cornerRadius = d(8)
                insetTop = 0
                insetBottom = 0
                minWidth = 0
                setPadding(d(10), 0, d(10), 0)
                layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, d(34))
                setOnClickListener {
                    dialog.dismiss()
                    showSearchableChapterUnitPicker(lockedSubject = true) {
                        showCustomPdfBuilderDialog(initialScopeMode = "custom")
                    }
                }
            }
            customCard.addView(infoTv)
            customCard.addView(pickBtn)
            body.addView(customCard)
        }

        // 2. Required Sections Checklist
        val selectedSecCount = listOf(incTheory, incTables, incDiagrams, incSolved, incBoardVvi, incMcqs).count { it }
        addSectionHeading(
            if (isEn) "2. Required Sections Checklist" else "2. PDF में शामिल करने वाले भाग",
            "$selectedSecCount/6"
        )

        fun addSectionCheck(label: String, checkedNow: Boolean, indent: Boolean = false, onToggle: (Boolean) -> Unit) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = makeCardBg(checkedNow)
                setPadding(d(10), d(6), d(10), d(6))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    topMargin = d(5)
                    if (indent) marginStart = d(22)
                }
            }
            val cb = CheckBox(this).apply {
                isChecked = checkedNow
                buttonTintList = ColorStateList.valueOf(brandInk)
                setOnCheckedChangeListener { _, checked ->
                    onToggle(checked)
                    renderBuilderBody()
                }
            }
            val tv = TextView(this).apply {
                text = label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (indent) 11.6f else 12.4f)
                setTextColor(primaryInk)
                setTypeface(null, if (checkedNow) Typeface.BOLD else Typeface.NORMAL)
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                setOnClickListener { cb.isChecked = !cb.isChecked }
            }
            row.addView(cb)
            row.addView(tv)
            body.addView(row)
        }

        addSectionCheck(if (isEn) "NCERT Core Theory & Definitions" else "NCERT मुख्य थ्योरी व परिभाषाएँ", incTheory) { incTheory = it }
        addSectionCheck(if (isEn) "Key Formulas, Laws & Summary Tables" else "प्रमुख सूत्र, नियम व सारांश तालिकाएँ", incTables) { incTables = it }
        addSectionCheck(if (isEn) "Labeled SVG Diagrams" else "नामांकित SVG चित्र (Diagrams)", incDiagrams) { incDiagrams = it }
        addSectionCheck(if (isEn) "NCERT Solved Examples & In-Text Questions" else "NCERT हल उदाहरण व पाठ्यनिहित प्रश्न", incSolved) { incSolved = it }
        addSectionCheck(if (isEn) "Board VVI Short (2M) & Long (5M) Answers" else "बोर्ड VVI लघु (2M) व दीर्घ (5M) उत्तर", incBoardVvi) { incBoardVvi = it }
        addSectionCheck(if (isEn) "Chapter MCQs & PYQs" else "अध्याय वस्तुनिष्ठ (MCQs) व PYQs", incMcqs) { incMcqs = it }
        if (incMcqs) {
            addSectionCheck(
                if (isEn) "Include Answer Key at End" else "अंत में उत्तर कुंजी (Answer Key) शामिल करें",
                incAnswerKeyAtEnd,
                indent = true
            ) { incAnswerKeyAtEnd = it }
        }

        // 3. Print Layout
        addSectionHeading(if (isEn) "3. Print Layout" else "3. प्रिंट लेआउट")
        val orientRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { bottomMargin = d(6) }
        }
        orientRow.addView(makeTogglePill(if (isEn) "📄 Portrait" else "📄 पोर्ट्रेट", !orientLandscape, 1f) {
            orientLandscape = false
            renderBuilderBody()
        })
        orientRow.addView(makeTogglePill(if (isEn) "🖼️ Landscape" else "🖼️ लैंडस्केप", orientLandscape, 1f) {
            orientLandscape = true
            renderBuilderBody()
        }.apply { (layoutParams as LinearLayout.LayoutParams).marginEnd = 0 })
        body.addView(orientRow)

        val colsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { bottomMargin = d(6) }
        }
        colsRow.addView(makeTogglePill(if (isEn) "1 Column" else "1 कॉलम", colCount == 1, 1f) {
            colCount = 1
            renderBuilderBody()
        })
        colsRow.addView(makeTogglePill(if (isEn) "2 Columns" else "2 कॉलम", colCount >= 2, 1f) {
            colCount = 2
            renderBuilderBody()
        }.apply { (layoutParams as LinearLayout.LayoutParams).marginEnd = 0 })
        body.addView(colsRow)

        val inkRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        }
        inkRow.addView(makeTogglePill(if (isEn) "🎨 Full Color" else "🎨 पूर्ण रंग", !inkBw, 1f) {
            inkBw = false
            renderBuilderBody()
        })
        inkRow.addView(makeTogglePill(if (isEn) "🖨️ Ink-Saver B&W" else "🖨️ इंक-सेवर B&W", inkBw, 1f) {
            inkBw = true
            renderBuilderBody()
        }.apply { (layoutParams as LinearLayout.LayoutParams).marginEnd = 0 })
        body.addView(inkRow)

        val canExport = selectedSecCount > 0 && (scopeMode != "units" || selectedUnitIds.isNotEmpty())
        btnGenerateDownload.isEnabled = canExport
        btnGenerateDownload.alpha = if (canExport) 1f else 0.45f
        btnSharePdf.isEnabled = canExport
        btnSharePdf.alpha = if (canExport) 1f else 0.45f

        scrollView.post { scrollView.scrollY = prevY }
    }

    fun executeBuildAndExport(shareMode: Boolean) {
        val selectedSecCount = listOf(incTheory, incTables, incDiagrams, incSolved, incBoardVvi, incMcqs).count { it }
        if (selectedSecCount == 0) {
            Toast.makeText(
                this,
                if (isEn) "Select at least 1 section to build your A4 PDF." else "A4 PDF बनाने के लिए कम से कम 1 भाग चुनें।",
                Toast.LENGTH_SHORT
            ).show()
            return
        }
        when (scopeMode) {
            "book" -> {
                activeScope = ExportScope.BOOK
                customSelectedChapterIds.clear()
                selectedNotesTopicIds.clear()
                activeFocusedTopicsByChapter = emptyMap()
            }
            "units" -> {
                val unitChIds = summary.units
                    .filter { selectedUnitIds.contains(it.id) }
                    .flatMap { it.chapterIds }
                    .distinct()
                if (unitChIds.isEmpty()) {
                    Toast.makeText(this, if (isEn) "Select at least 1 unit." else "कम से कम 1 इकाई चुनें।", Toast.LENGTH_SHORT).show()
                    return
                }
                activeScope = ExportScope.CUSTOM
                customSelectedChapterIds.clear()
                customSelectedChapterIds.addAll(unitChIds)
                activeChapterId = unitChIds.first()
                selectedNotesTopicIds.clear()
                activeFocusedTopicsByChapter = emptyMap()
            }
            else -> {
                val picked = selectedChapterIds(summary)
                if (picked.size == 1) {
                    activeScope = ExportScope.SINGLE
                    activeChapterId = picked.first()
                } else if (picked.size >= summary.chapterSummaries.size) {
                    activeScope = ExportScope.BOOK
                } else {
                    activeScope = ExportScope.CUSTOM
                    customSelectedChapterIds.clear()
                    customSelectedChapterIds.addAll(picked)
                    activeChapterId = picked.first()
                }
            }
        }
        printState = printState.copy(
            includeTheory = incTheory,
            includeTables = incTables,
            includeDiagrams = incDiagrams,
            includeSolvedExamples = incSolved,
            includeVvi = incBoardVvi,
            includeShortPyqs = incBoardVvi,
            includeLongPyqs = incBoardVvi,
            includeExpected2027 = incBoardVvi,
            includeObjectivePyqs = incMcqs,
            hideAnswers = !incAnswerKeyAtEnd,
            orientation = if (orientLandscape) PageOrientation.LANDSCAPE else PageOrientation.PORTRAIT,
            columnCount = colCount,
            inkMode = if (inkBw) InkMode.PURE_BW else InkMode.FULL_COLOR
        )
        AppPreferences.savePrintState(this, printState)
        dialog.dismiss()
        openNotesReaderForCurrentSelection()
        runWhenNotesReady {
            val notesWv = notesWebView ?: return@runWhenNotesReady
            val safeName = buildExportFileName()
            if (shareMode) {
                PdfExportHelper.shareWebViewPdf(
                    hostActivity,
                    notesWv,
                    safeName,
                    printState.isLandscape,
                    { err -> showActionError(err) }
                )
            } else {
                PdfExportHelper.downloadWebViewPdfSilently(
                    hostActivity,
                    notesWv,
                    safeName,
                    printState.isLandscape,
                    { savedPath ->
                        Toast.makeText(hostActivity, "✓ Saved: $savedPath", Toast.LENGTH_LONG).show()
                    },
                    { err -> showActionError(err) }
                )
            }
        }
    }

    setSafeClickListener(btnGenerateDownload, "Generate and download custom A4 PDF") {
        executeBuildAndExport(shareMode = false)
    }
    setSafeClickListener(btnSharePdf, "Share custom A4 PDF") {
        executeBuildAndExport(shareMode = true)
    }

    renderBuilderBody()
    dialog.setContentView(root)
    dialog.show()
}


