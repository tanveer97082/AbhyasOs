package com.bseb.revisionnotes

import java.util.Locale
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.roundToInt
import com.bseb.revisionnotes.print.PrintCssBuilder
import com.bseb.revisionnotes.print.PrintMathSanitizer
import com.bseb.revisionnotes.print.PrintScriptBuilder

/**
 * Manages Print Optimizer presets, readability labels, live cost/page estimation,
 * hardware-DPI calibrated 1:1 physical A4 rulers (top + left), Portrait/Landscape
 * orientation with continuous 1/2/3-column packing (zero right-column whitespace
 * before PYQs and balanced two-sided 2-Mark / 5-Mark PYQ flow).
 */
object PrintOptimizerManager {

    private const val STD_PX_PER_MM = 96.0f / 25.4f // 3.7795276 CSS px per mm at 96 DPI
    private val FORMULA_SIGNAL = Regex(
        "[=≠≤≥≈≡∝→⇒⇌±×÷√∫∑∏∆Δλμθπ²³⁴₀₁₂₃₄₅₆₇₈₉]|\\b[A-Za-z][A-Za-z0-9₀-₉]*\\s*/\\s*[A-Za-z][A-Za-z0-9₀-₉]*\\b"
    )
    private val THEOREM_SIGNAL = Regex(
        "\\b(?:theorem|law|principle|formula|equation|identity|relation)\\b|प्रमेय|नियम|सिद्धांत|सूत्र|समीकरण",
        RegexOption.IGNORE_CASE
    )
    private val DIMENSION_EXPRESSION = Regex("\\[[^\\]\\r\\n]{1,48}]")
    private val UNIT_SIGNAL = Regex(
        "\\b(?:m\\s*/\\s*s(?:\\^?2)?|kg|g|N|J|W|C|V|A|Ω|ohm|F|H|T|Pa|mol|Hz|eV|dyne|erg|cm|mm|km|s|min)\\b",
        RegexOption.IGNORE_CASE
    )
    private val CONSTANT_SIGNAL = Regex(
        "(?:\\b(?:c|G|h|k_B|R|N_A|e|ε₀|μ₀|g)\\b\\s*=|\\d+(?:\\.\\d+)?\\s*[×x]\\s*10\\s*[-−]?\\s*\\d+)",
        RegexOption.IGNORE_CASE
    )
    private val YEAR_FOUR_DIGIT = Regex("\\b(?:19|20)\\d{2}\\b")

    fun countDistinctYears(primaryYear: String, variants: List<QuestionVariantModel>): Int {
        val years = HashSet<String>()
        YEAR_FOUR_DIGIT.findAll(primaryYear).forEach { years.add(it.value) }
        variants.forEach { v ->
            YEAR_FOUR_DIGIT.findAll(v.year).forEach { years.add(it.value) }
        }
        return years.size
    }

    fun pocketPreset(currentOrientation: PageOrientation = PageOrientation.PORTRAIT): PrintOptimizerState =
        PrintOptimizerState(
            fontSizePx = 9.0f,
            lineHeight = 1.25f,
            marginMm = 4,
            columnCount = if (currentOrientation == PageOrientation.LANDSCAPE) 3 else 2,
            orientation = currentOrientation,
            inkMode = InkMode.PURE_BW,
            hideAnswers = false,
            includeDiagrams = true,
            includeTables = true,
            realPhysicalScale = false
        )

    fun examPreset(currentOrientation: PageOrientation = PageOrientation.PORTRAIT): PrintOptimizerState =
        PrintOptimizerState(
            fontSizePx = 11.0f,
            lineHeight = 1.4f,
            marginMm = 8,
            columnCount = 2,
            orientation = currentOrientation,
            inkMode = InkMode.ECO_COLOR,
            hideAnswers = false,
            includeDiagrams = true,
            includeTables = true,
            realPhysicalScale = false
        )

    fun largePrintPreset(currentOrientation: PageOrientation = PageOrientation.PORTRAIT): PrintOptimizerState =
        PrintOptimizerState(
            fontSizePx = 13.5f,
            lineHeight = 1.6f,
            marginMm = 14,
            columnCount = 1,
            orientation = currentOrientation,
            inkMode = InkMode.FULL_COLOR,
            hideAnswers = false,
            includeDiagrams = true,
            includeTables = true,
            realPhysicalScale = false
        )

    fun getReadabilityLabel(fontSizePx: Float): String {
        val px = String.format(Locale.US, "%.1f", fontSizePx)
        return when {
            fontSizePx <= 9.5f -> "फ़ॉन्ट: ${px}px — Pocket Cheat-Sheet (Small Print)"
            fontSizePx <= 11.5f -> "फ़ॉन्ट: ${px}px — Ideal Exam Print"
            fontSizePx <= 13.5f -> "फ़ॉन्ट: ${px}px — Comfortable Standard Print"
            else -> "फ़ॉन्ट: ${px}px — Large Print (High Readability)"
        }
    }

    fun estimatePrintCost(
        chapters: List<ChapterModel>,
        state: PrintOptimizerState
    ): PrintEstimate {
        val basePerChapter = 3.6f
        val fontFactor = (state.fontSizePx / 11.5f) * (state.fontSizePx / 11.5f)
        val colFactor = when (state.effectiveColumns) {
            3 -> 0.48f
            2 -> 0.62f
            else -> 1.0f
        }
        val marginFactor = 1.0f + ((state.marginMm - 8) * 0.024f)
        val diagramFactor = if (state.includeDiagrams) 1.0f else 0.78f
        val tableFactor = if (state.includeTables) 1.0f else 0.86f
        val tocPage = if (chapters.size > 1) 1 else 0

        val rawPages = chapters.size * basePerChapter * fontFactor * colFactor * marginFactor * diagramFactor * tableFactor
        val pages = max(1, rawPages.roundToInt()) + tocPage
        val duplex = max(1, ceil(pages / 2.0).toInt())
        return PrintEstimate(
            pages = pages,
            duplexSheets = duplex,
            bwCostInr = pages,
            colorCostInr = pages * 5
        )
    }

    fun buildOfflineA4Document(
        subject: SubjectFullModel,
        chapters: List<ChapterModel>,
        scope: ExportScope,
        state: PrintOptimizerState,
        cssPxPerMmX: Float = STD_PX_PER_MM,
        cssPxPerMmY: Float = STD_PX_PER_MM,
        screenXdpi: Float = 96.0f,
        focusedTopicsByChapter: Map<Int, List<String>> = emptyMap()
    ): String {
        val safePxPerMmX = cssPxPerMmX.coerceIn(1.5f, 12.0f)
        val safePxPerMmY = cssPxPerMmY.coerceIn(1.5f, 12.0f)
        val isUrdu = subject.id.equals("urdu", ignoreCase = true)
        val useEnglish = !isUrdu &&
            (subject.id.equals("english", ignoreCase = true) ||
                (AppPreferences.supportsMediumToggle(subject.id) && state.studyMedium == StudyMedium.ENGLISH))
        val useHandwritten = state.useHandwrittenFont && !isUrdu

        val sb = StringBuilder(65536)
        val sheetClasses = buildList {
            add("a4-sheet")
            if (isUrdu) add("rtl-urdu")
            if (useHandwritten) add("handwritten-kalam")
            add(if (state.isLandscape) "orient-landscape" else "orient-portrait")
            if (state.effectiveColumns == 3) add("cols-3")
            else if (state.effectiveColumns == 2) add("cols-2")
            if (state.inkMode.cssClass.isNotEmpty()) add(state.inkMode.cssClass)
            if (state.marginMm <= 6) add("tight-mode")
            if (!state.includeTheory) add("hide-theory")
            if (!state.includeTables) add("hide-tables")
            if (!state.includeDiagrams) add("hide-diagrams")
            if (!state.includeVvi) add("hide-vvi")
            if (!state.includeSolvedExamples) add("hide-solved-examples")
            if (!state.includeObjectivePyqs) add("hide-objective-pyqs")
            if (!state.includeShortPyqs) add("hide-short-pyqs")
            if (!state.includeLongPyqs) add("hide-long-pyqs")
            if (!state.includePageHeader) add("hide-page-header")
            if (state.hideAnswers) add("hide-answers")
        }.joinToString(" ")

        val viewportContent = "width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes"
        val htmlLangAttr = when {
            isUrdu -> "lang=\"ur\" dir=\"rtl\""
            useEnglish -> "lang=\"en\""
            else -> "lang=\"hi\""
        }

        sb.append("<!DOCTYPE html><html ").append(htmlLangAttr).append("><head><meta charset=\"UTF-8\"/>")
        sb.append("<meta name=\"viewport\" content=\"").append(viewportContent).append("\"/>")
        sb.append("<meta name=\"color-scheme\" content=\"light only\"/>")
        val docSubjectTitle = if (useEnglish) subject.nameEnglish else subject.nameHindi
        sb.append("<title>").append(PrintMathSanitizer.escapeHtml(docSubjectTitle)).append(" — AbhyasOS</title>")
        sb.append("<style>").append(PrintCssBuilder.buildCss(state, safePxPerMmX, safePxPerMmY, isUrdu, useHandwritten)).append("</style></head><body>")

        val modeClass = if (state.realPhysicalScale) "real-1to1" else "fit-width"
        sb.append("<div class=\"viewport-wrap ").append(modeClass).append("\">")

        if (state.realPhysicalScale) {
            sb.append(buildRulerMetaBar(state, screenXdpi, safePxPerMmX))
            sb.append("<div class=\"physical-pages-host\" id=\"physicalPagesHost\" dir=\"ltr\">")
            sb.append("<template id=\"physicalTopRuler\">${buildTopHorizontalRulerSvg(state, safePxPerMmX)}</template>")
            sb.append("<template id=\"physicalLeftRuler\">${buildLeftVerticalRulerSvg(state, safePxPerMmY)}</template>")
        } else {
            sb.append("<div class=\"stage-frame\">")
        }

        if (chapters.size > 1) {
            sb.append(buildTocSheetHtml(subject, chapters, scope, sheetClasses, isUrdu, useEnglish))
        }

        for (chapter in chapters) {
            val chTopics = focusedTopicsByChapter[chapter.id].orEmpty()
            sb.append(buildChapterSheetHtml(subject, chapter, sheetClasses, state, isUrdu, useEnglish, chTopics))
        }

        sb.append("</div>")

        sb.append("</div>")
        if (chapters.size == 1 && !state.realPhysicalScale) {
            sb.append(buildMobileTopicRecallDataTag(subject, chapters.first(), isUrdu, useEnglish))
        }
        sb.append("<script>").append(PrintScriptBuilder.buildInlineScript(state, safePxPerMmX, chapters.size == 1 && !state.realPhysicalScale)).append("</script>")
        sb.append("</body></html>")
        return sb.toString()
    }


    private fun buildMobileTopicRecallDataTag(
        subject: SubjectFullModel,
        chapter: ChapterModel,
        isUrdu: Boolean,
        useEnglish: Boolean
    ): String {
        val sb = StringBuilder(4096)
        sb.append("<script id=\"mobileTopicRecallData\" type=\"application/json\">{\"subjectId\":\"")
            .append(PrintMathSanitizer.jsonEscape(subject.id))
            .append("\",\"chapterId\":").append(chapter.id)
            .append(",\"isUrdu\":").append(isUrdu)
            .append(",\"useEnglish\":").append(useEnglish)
            .append(",\"mcqs\":[")
        val mcqs = chapter.mcqs.take(40)
        mcqs.forEachIndexed { idx, m ->
            if (idx > 0) sb.append(',')
            val qText = if (useEnglish && m.questionEn.isNotBlank()) m.questionEn else m.question
            val opts = if (useEnglish && m.optionsEn.size == 4) m.optionsEn else m.options
            val expl = if (useEnglish && m.explanationEn.isNotBlank()) m.explanationEn else m.explanation
            sb.append("{\"q\":\"").append(PrintMathSanitizer.jsonEscape(PrintMathSanitizer.escapeHtml(qText)))
                .append("\",\"opts\":[")
            opts.forEachIndexed { oi, o ->
                if (oi > 0) sb.append(',')
                sb.append('"').append(PrintMathSanitizer.jsonEscape(PrintMathSanitizer.escapeHtml(o))).append('"')
            }
            sb.append("],\"ans\":").append(m.correctIndex.coerceIn(0, 3))
                .append(",\"expl\":\"").append(PrintMathSanitizer.jsonEscape(PrintMathSanitizer.escapeHtml(expl)))
                .append("\",\"year\":\"").append(PrintMathSanitizer.jsonEscape(m.year))
                .append("\"}");
        }
        sb.append("]}</script>")
        return sb.toString()
    }

    private fun buildRulerMetaBar(
        state: PrintOptimizerState,
        screenXdpi: Float,
        cssPxPerMmX: Float
    ): String {
        val wMm = state.orientation.widthMm
        val hMm = state.orientation.heightMm
        val orientLabel = if (state.isLandscape) "Landscape" else "Portrait"
        val usableW = max(100, wMm - state.marginMm * 2)
        val dpiStr = screenXdpi.roundToInt()
        val pxMmStr = String.format(Locale.US, "%.2f", cssPxPerMmX)
        return """
            <div class="ruler-meta no-print">
              <span><strong>1:1 Physical A4 $orientLabel (${wMm}×${hMm}mm)</strong> · Print: ${usableW}mm · ${dpiStr} DPI (${pxMmStr} px/mm)</span>
              <span>↔ ↕ 2D पैन करें — 1 cm = असली 10 mm</span>
            </div>
        """.trimIndent()
    }

    private fun buildTopHorizontalRulerSvg(
        state: PrintOptimizerState,
        cssPxPerMmX: Float
    ): String {
        val wMm = state.orientation.widthMm
        val m = state.marginMm
        val usable = max(100, wMm - m * 2)
        val widthPx = String.format(Locale.US, "%.2f", wMm * cssPxPerMmX)
        val ticks = StringBuilder()
        val labels = StringBuilder()

        for (mm in 0..wMm) {
            val isCm = mm % 10 == 0
            val isHalf = !isCm && mm % 5 == 0
            val h = if (isCm) 12f else if (isHalf) 7.5f else 4.2f
            val col = if (isCm) "#0f172a" else if (isHalf) "#334155" else "#94a3b8"
            val sw = if (isCm) "0.42" else "0.24"
            ticks.append("<line x1=\"$mm\" y1=\"24\" x2=\"$mm\" y2=\"${24f - h}\" stroke=\"$col\" stroke-width=\"$sw\"/>")
            if (isCm) {
                val cm = mm / 10
                val txt = if (cm == 0) "0" else cm.toString()
                val left = String.format(Locale.US, "%.4f", mm * 100f / wMm)
                val alignment = if (mm == 0) "translateX(0)" else if (mm == wMm) "translateX(-100%)" else "translateX(-50%)"
                labels.append("<span class=\"ruler-cm-label\" style=\"left:$left%;transform:$alignment\">$txt</span>")
            }
        }
        if (wMm % 10 != 0) {
            val endpoint = String.format(Locale.US, "%.1f", wMm / 10f)
            labels.append("<span class=\"ruler-cm-label\" style=\"left:100%;transform:translateX(-100%)\">$endpoint</span>")
        }

        val colGuides = StringBuilder()
        val cols = state.effectiveColumns
        if (cols >= 2) {
            for (c in 1 until cols) {
                val gx = m + (usable.toFloat() * c / cols)
                val gxStr = String.format(Locale.US, "%.2f", gx)
                colGuides.append("<line x1=\"$gxStr\" y1=\"0\" x2=\"$gxStr\" y2=\"24\" stroke=\"#4f46e5\" stroke-width=\"0.4\" stroke-dasharray=\"1.5,1\"/>")
            }
        }

        return """
            <div class="a4-ruler-stage-top no-print" style="width:${widthPx}px;">
              <svg viewBox="0 0 $wMm 24" width="${widthPx}" height="24" preserveAspectRatio="none" class="ruler-svg-top">
                <rect x="0" y="0" width="$m" height="24" fill="#fde68a" opacity="0.72"/>
                <rect x="${wMm - m}" y="0" width="$m" height="24" fill="#fde68a" opacity="0.72"/>
                <rect x="$m" y="0" width="$usable" height="24" fill="#fffbeb"/>
                <line x1="$m" y1="0" x2="$m" y2="24" stroke="#0f766e" stroke-width="0.45" stroke-dasharray="1.2,0.8"/>
                <line x1="${wMm - m}" y1="0" x2="${wMm - m}" y2="24" stroke="#0f766e" stroke-width="0.45" stroke-dasharray="1.2,0.8"/>
                $colGuides
                $ticks
              </svg>
              $labels
            </div>
        """.trimIndent()
    }

    private fun buildLeftVerticalRulerSvg(
        state: PrintOptimizerState,
        cssPxPerMmY: Float
    ): String {
        val hMm = state.orientation.heightMm
        val m = state.marginMm
        val usable = max(100, hMm - m * 2)
        val heightPx = String.format(Locale.US, "%.2f", hMm * cssPxPerMmY)
        val ticks = StringBuilder()
        val labels = StringBuilder()

        for (mm in 0..hMm) {
            val isCm = mm % 10 == 0
            val isHalf = !isCm && mm % 5 == 0
            val w = if (isCm) 11f else if (isHalf) 7f else 4f
            val col = if (isCm) "#0f172a" else if (isHalf) "#334155" else "#94a3b8"
            val sw = if (isCm) "0.42" else "0.24"
            ticks.append("<line x1=\"24\" y1=\"$mm\" x2=\"${24f - w}\" y2=\"$mm\" stroke=\"$col\" stroke-width=\"$sw\"/>")
            if (isCm) {
                val cm = mm / 10
                val top = String.format(Locale.US, "%.4f", mm * 100f / hMm)
                val alignment = if (mm == 0) "translateY(0)" else if (mm == hMm) "translateY(-100%)" else "translateY(-50%)"
                labels.append("<span class=\"ruler-cm-label\" style=\"top:$top%;transform:$alignment\">$cm</span>")
            }
        }
        if (hMm % 10 != 0) {
            val endpoint = String.format(Locale.US, "%.1f", hMm / 10f)
            labels.append("<span class=\"ruler-cm-label\" style=\"top:100%;transform:translateY(-100%)\">$endpoint</span>")
        }

        return """
            <div class="a4-ruler-left no-print" style="height:${heightPx}px;">
              <svg viewBox="0 0 24 $hMm" width="24" height="${heightPx}" preserveAspectRatio="none" class="ruler-svg-left">
                <rect x="0" y="0" width="24" height="$m" fill="#fde68a" opacity="0.72"/>
                <rect x="0" y="${hMm - m}" width="24" height="$m" fill="#fde68a" opacity="0.72"/>
                <rect x="0" y="$m" width="24" height="$usable" fill="#fffbeb"/>
                <line x1="0" y1="$m" x2="24" y2="$m" stroke="#0f766e" stroke-width="0.45" stroke-dasharray="1.2,0.8"/>
                <line x1="0" y1="${hMm - m}" x2="24" y2="${hMm - m}" stroke="#0f766e" stroke-width="0.45" stroke-dasharray="1.2,0.8"/>
                $ticks
              </svg>
              $labels
            </div>
        """.trimIndent()
    }

    private fun buildTocSheetHtml(
        subject: SubjectFullModel,
        chapters: List<ChapterModel>,
        scope: ExportScope,
        sheetClasses: String,
        isUrdu: Boolean,
        useEnglish: Boolean
    ): String {
        val rows = StringBuilder()
        for (ch in chapters) {
            val primaryTitle = if (useEnglish && ch.titleEnglish.isNotBlank()) ch.titleEnglish else ch.titleHindi
            val secondaryTitle = if (useEnglish) ch.titleHindi else ch.titleEnglish
            rows.append(
                "<tr><td style=\"text-align:center;font-weight:700;\">${ch.id}</td>" +
                    "<td><strong>${PrintMathSanitizer.escapeHtml(primaryTitle)}</strong><br/><span style=\"font-size:0.84em;color:#475569;\" dir=\"ltr\">${PrintMathSanitizer.escapeHtml(secondaryTitle)}</span></td>" +
                    "<td style=\"text-align:center;\">${PrintMathSanitizer.escapeHtml(ch.bsebMarksRange)}</td></tr>"
            )
        }
        val dirAttr = if (isUrdu) "dir=\"rtl\" lang=\"ur\"" else if (useEnglish) "lang=\"en\"" else ""
        val headerTitle = when {
            isUrdu -> "بہار بورڈ جماعت ۱۲ — ${PrintMathSanitizer.escapeHtml(subject.nameHindi)} (${PrintMathSanitizer.escapeHtml(subject.nameEnglish)})"
            useEnglish -> "Bihar Board Class 12 — ${PrintMathSanitizer.escapeHtml(subject.nameEnglish)} (English Medium)"
            else -> "बिहार बोर्ड कक्षा 12 — ${PrintMathSanitizer.escapeHtml(subject.nameHindi)} (${PrintMathSanitizer.escapeHtml(subject.nameEnglish)})"
        }
        val label = when {
            isUrdu -> when (scope) {
                ExportScope.BOOK -> "مکمل کتاب (${chapters.size} ابواب)"
                ExportScope.CUSTOM -> "منتخب اسباق (${chapters.size} ابواب)"
                else -> "مکمل حصہ (${chapters.size} ابواب)"
            }
            useEnglish -> {
                val chWord = if (chapters.size == 1) "Chapter" else "Chapters"
                when (scope) {
                    ExportScope.BOOK -> "Complete Book (${chapters.size} $chWord)"
                    ExportScope.CUSTOM -> "Selected Chapters (${chapters.size} $chWord)"
                    else -> "Unit Booklet (${chapters.size} $chWord)"
                }
            }
            else -> when (scope) {
                ExportScope.BOOK -> "संपूर्ण पुस्तक (${chapters.size} अध्याय)"
                ExportScope.CUSTOM -> "चयनित अध्याय (${chapters.size} अध्याय)"
                else -> "इकाई बुकलेट (${chapters.size} अध्याय)"
            }
        }
        val th1 = when {
            isUrdu -> "سبق"
            useEnglish -> "Ch."
            else -> "अध्याय"
        }
        val th2 = when {
            isUrdu -> "عنوانِ سبق"
            useEnglish -> "Chapter Title"
            else -> "अध्याय का नाम"
        }
        val th3 = when {
            isUrdu -> "نمبرات"
            useEnglish -> "Board Marks"
            else -> "बोर्ड अंक"
        }

        return """
            <article class="$sheetClasses" $dirAttr data-toc-sheet="true">
              <header class="header-banner">
                <h1>$headerTitle</h1>
                <div class="header-sub">$label · ${PrintMathSanitizer.escapeHtml(subject.totalMarksLabel)}</div>
              </header>
              <table class="bio-table">
                <thead><tr><th style="width:12%">$th1</th><th style="width:68%">$th2</th><th style="width:20%">$th3</th></tr></thead>
                <tbody>$rows</tbody>
              </table>
            </article>
        """.trimIndent()
    }

    private fun buildChapterSheetHtml(
        subject: SubjectFullModel,
        chapter: ChapterModel,
        sheetClasses: String,
        state: PrintOptimizerState,
        isUrdu: Boolean,
        useEnglish: Boolean,
        focusedTopics: List<String> = emptyList()
    ): String {
        val rawTheory = if (useEnglish) {
            if (chapter.fullNotesHtmlEn.isNotBlank()) {
                chapter.fullNotesHtmlEn
            } else {
                buildStructuredChapterHtml(chapter, isUrdu = false, useEnglish = true, focusedTopics = focusedTopics)
            }
        } else {
            if (chapter.fullNotesHtml.isNotBlank()) {
                chapter.fullNotesHtml
            } else {
                buildStructuredChapterHtml(chapter, isUrdu = isUrdu, useEnglish = false, focusedTopics = focusedTopics)
            }
        }
        val theory = PrintMathSanitizer.sanitizeMathHtml(rawTheory).replace(
            Regex("""(<div\b[^>]*class="[^"]*table-scroll-wrap[^"]*"[^>]*>[\s\S]*?</div>)|(<table\b[\s\S]*?</table>)""", RegexOption.IGNORE_CASE)
        ) { mr ->
            if (mr.groupValues[1].isNotEmpty()) mr.groupValues[1]
            else """<div class="table-scroll-wrap" data-section="tables">${mr.groupValues[2]}</div>"""
        }
        val topicFocusHtml = buildTopicFocusBannerAndSpotlightHtml(chapter, focusedTopics, isUrdu, useEnglish)
        val isPhysics = subject.id == "physics"
        val isMath = subject.id == "mathematics"
        val smartReferenceHtml = buildString {
            if (state.includeFormulas && (isPhysics || isMath)) {
                append(buildFormulaReferenceHtml(chapter, isUrdu, useEnglish))
            }
            if (state.includeUnitsDimensions && isPhysics) {
                append(buildUnitsDimensionsHtml(chapter, isUrdu, useEnglish))
            }
        }
        val notesHtml = "$topicFocusHtml$smartReferenceHtml<div class=\"theory-content\">$theory</div>"

        val pyqHtml = buildPyqHtml(chapter, isUrdu, useEnglish, state)
        val expected2027Html = buildExpected2027Html(chapter, isUrdu, useEnglish, state)
        val dirAttr = if (isUrdu) "dir=\"rtl\" lang=\"ur\"" else if (useEnglish) "lang=\"en\"" else ""
        val chTitle = when {
            isUrdu -> "سبق ${chapter.id}: ${PrintMathSanitizer.escapeHtml(stripChapterNumberPrefix(chapter.id, chapter.titleHindi))}"
            useEnglish -> "Chapter ${chapter.id}: ${PrintMathSanitizer.escapeHtml(stripChapterNumberPrefix(chapter.id, chapter.titleEnglish.ifBlank { chapter.titleHindi }))}"
            else -> "अध्याय ${chapter.id}: ${PrintMathSanitizer.escapeHtml(stripChapterNumberPrefix(chapter.id, chapter.titleHindi))}"
        }
        val subLine = if (useEnglish) {
            "${PrintMathSanitizer.escapeHtml(subject.nameEnglish)} · ${PrintMathSanitizer.escapeHtml(chapter.unitLabelEn.ifBlank { chapter.unitLabel })} · ${PrintMathSanitizer.escapeHtml(chapter.bsebMarksRange)}"
        } else {
            "${PrintMathSanitizer.escapeHtml(subject.nameHindi)} · ${PrintMathSanitizer.escapeHtml(chapter.unitLabel)} · ${PrintMathSanitizer.escapeHtml(chapter.bsebMarksRange)}"
        }
        val footerLeft = when {
            isUrdu -> "AbhyasOS · ${PrintMathSanitizer.escapeHtml(subject.nameHindi)} · سبق ${chapter.id}"
            useEnglish -> "AbhyasOS · Class 12 ${PrintMathSanitizer.escapeHtml(subject.nameEnglish)} · Ch ${chapter.id}"
            else -> "AbhyasOS · कक्षा 12 ${PrintMathSanitizer.escapeHtml(subject.nameHindi)} · अध्याय ${chapter.id}"
        }
        val footerRight = listOfNotNull(
            state.studentFooterLabel.takeIf { it.isNotBlank() }?.let(PrintMathSanitizer::escapeHtml),
            if (isUrdu) "۲۰۱۱ تا ۲۰۲۶ سابقہ سوالات · متوقع سوالات · آف لائن A4" else "2011–2026 PYQs · Expected Board Set · A4 Print"
        ).joinToString(" · ")

        return """
            <article class="$sheetClasses" $dirAttr data-chapter-id="${chapter.id}">
              <header class="header-banner">
                <h1>$chTitle</h1>
                <div class="header-sub">$subLine</div>
              </header>
              <div class="notes-body-source is-packed-hidden">
                $notesHtml
                $pyqHtml
                $expected2027Html
              </div>
              <footer class="sheet-footer">
                <span>$footerLeft</span>
                <span>$footerRight</span>
                <span class="sheet-page-number"></span>
              </footer>
            </article>
        """.trimIndent()
    }

    private fun buildFormulaReferenceHtml(chapter: ChapterModel, isUrdu: Boolean, useEnglish: Boolean): String {
        val formulas = collectChapterText(chapter, useEnglish)
            .flatMap { it.split(Regex("(?:\\r?\\n|<br\\s*/?>|</p>|[;।])", RegexOption.IGNORE_CASE)) }
            .map(::plainText)
            .map { it.trim().trim('.', '।', ';', ':') }
            .filter { it.length in 3..260 }
            .filter { FORMULA_SIGNAL.containsMatchIn(it) || THEOREM_SIGNAL.containsMatchIn(it) }
            .distinctBy { it.lowercase(Locale.ROOT) }
            .take(40)
        if (formulas.isEmpty()) return ""
        val title = when {
            isUrdu -> "فارمولے اور مساوات (Formula & Equation Sheet)"
            useEnglish -> "Formula & Equation Quick Reference Sheet"
            else -> "सूत्र एवं समीकरण (Formula & Equation Sheet)"
        }
        return buildString {
            append("<section class=\"smart-reference-box formula-reference\" data-pdf-block>")
            append("<h2>").append(PrintMathSanitizer.escapeHtml(title)).append("</h2><ul>")
            formulas.forEach { append("<li>").append(PrintMathSanitizer.escapeHtml(it)).append("</li>") }
            append("</ul></section>")
        }
    }

    private fun buildUnitsDimensionsHtml(chapter: ChapterModel, isUrdu: Boolean, useEnglish: Boolean): String {
        val source = collectChapterText(chapter, useEnglish)
        val entries = buildList {
            source.forEach { raw ->
                val text = plainText(raw)
                DIMENSION_EXPRESSION.findAll(text).forEach { match -> add(match.value.trim()) }
                text.split(Regex("(?:\\r?\\n|[;।])"))
                    .map(String::trim)
                    .filter { it.length in 3..220 && (UNIT_SIGNAL.containsMatchIn(it) || CONSTANT_SIGNAL.containsMatchIn(it)) }
                    .forEach(::add)
            }
        }.distinctBy { it.lowercase(Locale.ROOT) }.take(30)
        if (entries.isEmpty()) return ""
        val title = when {
            isUrdu -> "اکائیاں، ابعاد اور مستقلات (Units, Dimensions & Constants)"
            useEnglish -> "SI Units, Dimensions & Constants"
            else -> "SI मात्रक, विमा एवं नियतांक (Units, Dimensions & Constants)"
        }
        return buildString {
            append("<section class=\"smart-reference-box units-reference\" data-pdf-block>")
            append("<h2>").append(PrintMathSanitizer.escapeHtml(title)).append("</h2><ul>")
            entries.forEach { append("<li>").append(PrintMathSanitizer.escapeHtml(it)).append("</li>") }
            append("</ul></section>")
        }
    }

    private fun collectChapterText(chapter: ChapterModel, useEnglish: Boolean): List<String> = buildList {
        if (useEnglish && (chapter.overviewEn.isNotBlank() || chapter.keyPointGroupsEn.isNotEmpty())) {
            add(chapter.overviewEn)
            chapter.keyPointGroupsEn.forEach { group ->
                add(group.heading)
                addAll(group.points)
            }
            chapter.tableEn?.let { table ->
                add(table.title)
                addAll(table.headers)
                table.rows.forEach { addAll(it) }
            }
            addAll(chapter.importantFactsEn)
            addAll(chapter.mcqs.map { it.questionEn.ifBlank { it.question } })
        } else {
            add(chapter.overview)
            chapter.keyPointGroups.forEach { group ->
                add(group.heading)
                addAll(group.points)
            }
            chapter.definitions.forEach { definition ->
                add(definition.term)
                add(definition.englishTerm)
                add(definition.definition)
            }
            chapter.table?.let { table ->
                add(table.title)
                addAll(table.headers)
                table.rows.forEach { addAll(it) }
            }
            addAll(chapter.importantFacts)
            addAll(chapter.mcqs.map { it.question })
            addAll(chapter.shortQuestions.map { it.question })
            addAll(chapter.longQuestions.map { it.question })
            if (chapter.fullNotesHtml.isNotBlank()) add(chapter.fullNotesHtml)
        }
    }.filter(String::isNotBlank)

    private fun plainText(raw: String): String = raw
        .replace(Regex("<[^>]*>"), " ")
        .replace("&nbsp;", " ", ignoreCase = true)
        .replace("&amp;", "&", ignoreCase = true)
        .replace("&lt;", "<", ignoreCase = true)
        .replace("&gt;", ">", ignoreCase = true)
        .replace(Regex("\\s+"), " ")
        .trim()

    private fun extractTopicKeywords(focusedTopics: List<String>): List<String> {
        return focusedTopics
            .flatMap { topic ->
                topic.replace(Regex("^[0-9.]+\\s*"), "")
                    .split(Regex("[\\s,;:()—–\\-/]+"))
                    .map { it.trim().lowercase(Locale.ROOT) }
            }
            .filter { it.length >= 3 }
            .distinct()
    }

    private fun textMatchesTopicKeywords(text: String, keywords: List<String>): Boolean {
        if (keywords.isEmpty()) return false
        val hay = text.lowercase(Locale.ROOT)
        return keywords.any { hay.contains(it) }
    }

    private fun buildTopicFocusBannerAndSpotlightHtml(
        ch: ChapterModel,
        focusedTopics: List<String>,
        isUrdu: Boolean,
        useEnglish: Boolean
    ): String {
        if (focusedTopics.isEmpty()) return ""
        val sb = StringBuilder()
        val label = when {
            isUrdu -> "🎯 منتخب NCERT موضوعات (Focused Topics): "
            useEnglish -> "🎯 Focused NCERT Topics: "
            else -> "🎯 चयनित NCERT टॉपिक (Focused Topics): "
        }
        sb.append("<div class=\"notes-topic-focus-box\" data-pdf-block><strong>")
            .append(PrintMathSanitizer.escapeHtml(label))
            .append("</strong>")
            .append(PrintMathSanitizer.escapeHtml(focusedTopics.joinToString(" · ")))
            .append("</div>")

        val keywords = extractTopicKeywords(focusedTopics)
        val groups = if (useEnglish && ch.keyPointGroupsEn.isNotEmpty()) ch.keyPointGroupsEn else ch.keyPointGroups
        val matchedGroups = groups.filter { grp ->
            textMatchesTopicKeywords(grp.heading, keywords) ||
                grp.points.any { textMatchesTopicKeywords(it, keywords) }
        }
        if (matchedGroups.isNotEmpty() && ((useEnglish && ch.fullNotesHtmlEn.isNotBlank()) || (!useEnglish && ch.fullNotesHtml.isNotBlank()))) {
            val spotlightTitle = when {
                isUrdu -> "🎯 منتخب موضوعات کا خلاصہ"
                useEnglish -> "🎯 Focused Topic Highlights"
                else -> "🎯 चयनित टॉपिक मुख्य बिंदु"
            }
            sb.append("<div class=\"topic-focused-section\" data-pdf-block>")
            sb.append("<h2 class=\"sec-banner theory-block\" data-pdf-block>").append(PrintMathSanitizer.escapeHtml(spotlightTitle)).append("</h2>")
            for (grp in matchedGroups) {
                sb.append("<div class=\"box-flow\" data-pdf-block><strong>").append(PrintMathSanitizer.escapeHtml(grp.heading)).append("</strong><ul class=\"note-list\">")
                for (pt in grp.points.take(6)) {
                    sb.append("<li>").append(PrintMathSanitizer.escapeHtml(pt)).append("</li>")
                }
                sb.append("</ul></div>")
            }
            sb.append("</div>")
        }
        return sb.toString()
    }

    private fun buildStructuredChapterHtml(
        ch: ChapterModel,
        isUrdu: Boolean,
        useEnglish: Boolean,
        focusedTopics: List<String> = emptyList()
    ): String {
        val sb = StringBuilder()
        val overview = if (useEnglish && ch.overviewEn.isNotBlank()) ch.overviewEn else ch.overview
        val groups = if (useEnglish && ch.keyPointGroupsEn.isNotEmpty()) ch.keyPointGroupsEn else ch.keyPointGroups
        val tbl = if (useEnglish && ch.tableEn != null) ch.tableEn else ch.table
        val facts = if (useEnglish && ch.importantFactsEn.isNotEmpty()) ch.importantFactsEn else ch.importantFacts
        val keywords = extractTopicKeywords(focusedTopics)
        val matchedGroupSet = if (keywords.isNotEmpty()) {
            groups.filter { grp ->
                textMatchesTopicKeywords(grp.heading, keywords) ||
                    grp.points.any { textMatchesTopicKeywords(it, keywords) }
            }
        } else {
            emptyList()
        }
        val activeGroups = if (matchedGroupSet.isNotEmpty()) matchedGroupSet else groups

        if (overview.isNotBlank()) {
            val overviewLbl = when {
                isUrdu -> "سبق کا خلاصہ: "
                useEnglish -> "Chapter Overview: "
                else -> "अध्याय सारांश: "
            }
            sb.append("<div class=\"box-ncert theory-block\" data-section=\"theory\" data-pdf-block><strong>").append(overviewLbl).append("</strong>")
                .append(PrintMathSanitizer.escapeHtml(overview)).append("</div>")
        }
        for ((idx, grp) in activeGroups.withIndex()) {
            val isFocused = matchedGroupSet.isNotEmpty()
            if (isFocused) sb.append("<div class=\"topic-focused-section\" data-pdf-block>")
            sb.append("<h2 class=\"sec-banner theory-block\" data-section=\"theory\" data-pdf-block data-pdf-keep-with-next=\"true\">")
                .append("${idx + 1}. ${PrintMathSanitizer.escapeHtml(grp.heading)}</h2>")
            sb.append("<ul class=\"note-list theory-block\" data-section=\"theory\">")
            for (pt in grp.points) {
                sb.append("<li data-pdf-block>").append(PrintMathSanitizer.escapeHtml(pt)).append("</li>")
            }
            sb.append("</ul>")
            if (isFocused) sb.append("</div>")
        }
        if (!useEnglish && ch.definitions.isNotEmpty()) {
            val defTitle = if (isUrdu) "اہم تعریفات اور ادبی اصطلاحات" else "प्रमुख परिभाषाएँ एवं सूत्र"
            sb.append("<h2 class=\"sec-banner theory-block\" data-section=\"theory\" data-pdf-block data-pdf-keep-with-next=\"true\">$defTitle</h2>")
            for (d in ch.definitions) {
                sb.append("<div class=\"box-flow theory-block\" data-section=\"theory\" data-pdf-block><strong>")
                    .append(PrintMathSanitizer.escapeHtml(d.term))
                if (!isUrdu && d.englishTerm.isNotBlank()) sb.append(" (${PrintMathSanitizer.escapeHtml(d.englishTerm)})")
                sb.append(":</strong> ").append(PrintMathSanitizer.escapeHtml(d.definition)).append("</div>")
            }
        }
        tbl?.let { t ->
            if (t.headers.isNotEmpty() && t.rows.isNotEmpty()) {
                sb.append("<div class=\"table-wrapper-block table-container\" data-section=\"tables\" data-pdf-block data-pdf-table=\"true\">")
                sb.append("<div class=\"table-cap\">").append(PrintMathSanitizer.escapeHtml(t.title)).append("</div>")
                sb.append("<table class=\"bio-table\"><thead><tr>")
                for (h in t.headers) sb.append("<th>").append(PrintMathSanitizer.escapeHtml(h)).append("</th>")
                sb.append("</tr></thead><tbody>")
                for (r in t.rows) {
                    sb.append("<tr>")
                    for (cell in r) sb.append("<td>").append(PrintMathSanitizer.escapeHtml(cell)).append("</td>")
                    sb.append("</tr>")
                }
                sb.append("</tbody></table></div>")
            }
        }
        if (facts.isNotEmpty()) {
            val factTitle = when {
                isUrdu -> "بورڈ امتحان کے انتہائی اہم نکات"
                useEnglish -> "BSEB VVI Board Exam Key Facts"
                else -> "बोर्ड परीक्षा VVI तथ्य"
            }
            sb.append("<div class=\"box-vvi vvi-box\" data-section=\"vvi\" data-pdf-block><span class=\"box-title\">$factTitle</span><ul class=\"note-list\">")
            for (f in facts) {
                sb.append("<li>").append(PrintMathSanitizer.escapeHtml(f)).append("</li>")
            }
            sb.append("</ul></div>")
        }
        return sb.toString()
    }

    private fun formatYearBadge(rawYear: String): String {
        val clean = rawYear.trim()
        if (clean.isEmpty()) return ""
        return if (clean.contains("BSEB", ignoreCase = true)) {
            "[${PrintMathSanitizer.escapeHtml(clean)}]"
        } else {
            "[BSEB ${PrintMathSanitizer.escapeHtml(clean)}]"
        }
    }

    private fun buildPyqHtml(ch: ChapterModel, isUrdu: Boolean, useEnglish: Boolean, state: PrintOptimizerState): String {
        val filterMode = state.pyqFilterMode
        val filteredMcqs = when (filterMode) {
            PyqFilterMode.REPEATED_VVI -> ch.mcqs.filter { countDistinctYears(it.year, it.variants) >= 2 }
            PyqFilterMode.UNIQUE_ONLY -> ch.mcqs.filter { countDistinctYears(it.year, it.variants) == 1 }
            PyqFilterMode.ALL -> ch.mcqs
        }
        val filteredShorts = when (filterMode) {
            PyqFilterMode.REPEATED_VVI -> ch.shortQuestions.filter { countDistinctYears(it.year, it.variants) >= 2 }
            PyqFilterMode.UNIQUE_ONLY -> ch.shortQuestions.filter { countDistinctYears(it.year, it.variants) == 1 }
            PyqFilterMode.ALL -> ch.shortQuestions
        }
        val filteredLongs = when (filterMode) {
            PyqFilterMode.REPEATED_VVI -> ch.longQuestions.filter { countDistinctYears(it.year, it.variants) >= 2 }
            PyqFilterMode.UNIQUE_ONLY -> ch.longQuestions.filter { countDistinctYears(it.year, it.variants) == 1 }
            PyqFilterMode.ALL -> ch.longQuestions
        }

        val anySectionRequested = state.includeObjectivePyqs || state.includeShortPyqs || state.includeLongPyqs
        if (!anySectionRequested) return ""

        val hasMcqs = state.includeObjectivePyqs && filteredMcqs.isNotEmpty()
        val hasShorts = state.includeShortPyqs && filteredShorts.isNotEmpty()
        val hasLongs = state.includeLongPyqs && filteredLongs.isNotEmpty()

        val sb = StringBuilder()
        val pyqBanner = when {
            isUrdu -> when (filterMode) {
                PyqFilterMode.REPEATED_VVI -> "بار بار پوچھے گئے VVI سوالات (≥2 برس PYQ)"
                PyqFilterMode.UNIQUE_ONLY -> "ایک سال میں پوچھے گئے منفرد سوالات (Unique Single-Year PYQ)"
                PyqFilterMode.ALL -> "بہار بورڈ گزشتہ برسوں کے سوالات (2011–2026 PYQ)"
            }
            useEnglish -> when (filterMode) {
                PyqFilterMode.REPEATED_VVI -> "BSEB Repeated VVI PYQs (Asked ≥2 Distinct Years)"
                PyqFilterMode.UNIQUE_ONLY -> "BSEB Unique Single-Year PYQs (Asked Once)"
                PyqFilterMode.ALL -> "Bihar Board Previous Year Questions (2011–2026 PYQ Bank)"
            }
            else -> when (filterMode) {
                PyqFilterMode.REPEATED_VVI -> "बिहार बोर्ड बार-बार पूछे गए VVI प्रश्न (≥2 वर्ष PYQ)"
                PyqFilterMode.UNIQUE_ONLY -> "बिहार बोर्ड अद्वितीय एकल-वर्ष प्रश्न (Unique Single-Year PYQ)"
                PyqFilterMode.ALL -> "बिहार बोर्ड विगत वर्षों के प्रश्न (2011–2026 PYQ Bank)"
            }
        }
        val orPrefix = when {
            isUrdu -> "یا:"
            useEnglish -> "↳ Or:"
            else -> "↳ या:"
        }
        val ansPrefix = when {
            isUrdu -> "جواب:"
            useEnglish -> "Ans:"
            else -> "उत्तर:"
        }

        if (!hasMcqs && !hasShorts && !hasLongs) {
            if (filterMode == PyqFilterMode.ALL) return ""
            val emptyMsg = when {
                isUrdu -> "اس فلٹر کے تحت اس سبق میں سوالات موجود نہیں۔ تمام سوالات دیکھنے کے لیے PYQ Filter کو All کریں۔"
                useEnglish -> "No PYQs match the selected filter in this chapter. Switch PYQ Filter to 'All PYQs' in Print Studio to view all questions."
                else -> "इस अध्याय में चयनित फ़िल्टर के अंतर्गत प्रश्न नहीं हैं। सभी प्रश्न देखने हेतु Print Studio में PYQ Filter को All चुनें।"
            }
            sb.append("<h2 class=\"sec-banner pyq-banner\" data-pdf-block>$pyqBanner</h2>")
            sb.append("<div class=\"box-flow\" data-pdf-block>").append(emptyMsg).append("</div>")
            return sb.toString()
        }

        sb.append("<h2 class=\"sec-banner pyq-banner\" data-pdf-block data-pdf-keep-with-next=\"true\">$pyqBanner</h2>")

        if (hasMcqs) {
            val mcqTitle = when {
                isUrdu -> "۱-نمبر معروضی سوالات (Objective MCQs)"
                useEnglish -> "1-Mark Objective Questions (MCQs)"
                else -> "1-अंक वस्तुनिष्ठ प्रश्न (Objective MCQs)"
            }
            sb.append("<h3 class=\"sub-heading pyq-mcq\" data-pdf-block data-pdf-keep-with-next=\"true\">$mcqTitle</h3>")
            val labels = if (isUrdu) listOf("(الف)", "(ب)", "(ج)", "(د)") else listOf("(A)", "(B)", "(C)", "(D)")
            val qTag = if (isUrdu) "سوال" else "Q"
            for ((idx, m) in filteredMcqs.withIndex()) {
                val qText = if (useEnglish && m.questionEn.isNotBlank()) m.questionEn else m.question
                val optsList = if (useEnglish && m.optionsEn.size >= 2) m.optionsEn else m.options
                val expText = if (useEnglish && m.explanationEn.isNotBlank()) m.explanationEn else m.explanation
                sb.append("<div class=\"pyq-item pyq-mcq\" data-pool=\"pyq\" data-correct-idx=\"${m.correctIndex}\" data-pdf-block>")
                sb.append("<div class=\"pyq-q\"><strong>$qTag ${idx + 1}.</strong> ${PrintMathSanitizer.escapeHtml(qText)} <span class=\"yr-tag\" dir=\"ltr\">${formatYearBadge(m.year)}</span></div>")
                if (!useEnglish) {
                    for (v in m.variants) {
                        sb.append("<div class=\"pyq-variant\">$orPrefix ${PrintMathSanitizer.escapeHtml(v.question)} <span class=\"yr-tag\" dir=\"ltr\">${formatYearBadge(v.year)}</span></div>")
                    }
                }
                sb.append("<div class=\"pyq-opts\">")
                for ((oIdx, opt) in optsList.withIndex()) {
                    val lbl = labels.getOrElse(oIdx) { "(${oIdx + 1})" }
                    sb.append("<span><strong>$lbl</strong> ${PrintMathSanitizer.escapeHtml(opt)}</span>")
                }
                sb.append("</div>")
                val ansLbl = labels.getOrElse(m.correctIndex) { labels.firstOrNull() ?: "" }
                val ansTxt = optsList.getOrElse(m.correctIndex) { "" }
                sb.append("<div class=\"pyq-direct-ans\"><strong>$ansPrefix $ansLbl ${PrintMathSanitizer.escapeHtml(ansTxt)}</strong>")
                if (expText.isNotBlank()) sb.append(" — ${PrintMathSanitizer.escapeHtml(expText)}")
                sb.append("</div>")
                sb.append("<div class=\"pyq-blank-ans\">$ansPrefix __________</div>")
                sb.append("</div>")
            }
        }

        if (hasShorts) {
            val shortTitle = when {
                isUrdu -> "۲-نمبر مختصر سوالات (Short Answer PYQs)"
                useEnglish -> "2-Mark Short Answer Questions (PYQs)"
                else -> "2-अंक लघु उत्तरीय प्रश्न (Short Answer PYQs)"
            }
            val sTag = if (isUrdu) "مختصر" else "S"
            sb.append("<h3 class=\"sub-heading pyq-short\" data-pdf-block data-pdf-keep-with-next=\"true\">$shortTitle</h3>")
            for ((idx, s) in filteredShorts.withIndex()) {
                val qText = if (useEnglish && s.questionEn.isNotBlank()) s.questionEn else s.question
                val pts = if (useEnglish && s.answerPointsEn.isNotEmpty()) s.answerPointsEn else s.answerPoints
                sb.append("<div class=\"pyq-subj-item pyq-short\" data-pdf-block>")
                sb.append("<div class=\"pyq-q\"><strong>$sTag ${idx + 1}.</strong> ${PrintMathSanitizer.escapeHtml(qText)} <span class=\"yr-tag\" dir=\"ltr\">${formatYearBadge(s.year)}</span></div>")
                if (!useEnglish) {
                    for (v in s.variants) {
                        sb.append("<div class=\"pyq-variant\">$orPrefix ${PrintMathSanitizer.escapeHtml(v.question)} <span class=\"yr-tag\" dir=\"ltr\">${formatYearBadge(v.year)}</span></div>")
                    }
                }
                sb.append("<div class=\"pyq-direct-ans\"><ul class=\"pyq-ans-list\">")
                for (pt in pts) sb.append("<li>${PrintMathSanitizer.escapeHtml(pt)}</li>")
                sb.append("</ul></div>")
                sb.append("<div class=\"pyq-blank-ans\">$ansPrefix ____________________________________</div>")
                sb.append("</div>")
            }
        }

        if (hasLongs) {
            val longTitle = when {
                isUrdu -> "۵-نمبر طویل سوالات (Long Answer PYQs)"
                useEnglish -> "5-Mark Long Answer Questions (PYQs)"
                else -> "5-अंक दीर्घ उत्तरीय प्रश्न (Long Answer PYQs)"
            }
            val lTag = if (isUrdu) "طویل" else "L"
            sb.append("<h3 class=\"sub-heading pyq-long\" data-pdf-block data-pdf-keep-with-next=\"true\">$longTitle</h3>")
            for ((idx, l) in filteredLongs.withIndex()) {
                val qText = if (useEnglish && l.questionEn.isNotBlank()) l.questionEn else l.question
                val pts = if (useEnglish && l.answerPointsEn.isNotEmpty()) l.answerPointsEn else l.answerPoints
                sb.append("<div class=\"pyq-subj-item pyq-long\" data-pdf-block>")
                sb.append("<div class=\"pyq-q\"><strong>$lTag ${idx + 1}.</strong> ${PrintMathSanitizer.escapeHtml(qText)} <span class=\"yr-tag\" dir=\"ltr\">${formatYearBadge(l.year)}</span></div>")
                if (!useEnglish) {
                    for (v in l.variants) {
                        sb.append("<div class=\"pyq-variant\">$orPrefix ${PrintMathSanitizer.escapeHtml(v.question)} <span class=\"yr-tag\" dir=\"ltr\">${formatYearBadge(v.year)}</span></div>")
                    }
                }
                sb.append("<div class=\"pyq-direct-ans\"><ul class=\"pyq-ans-list\">")
                for (pt in pts) sb.append("<li>${PrintMathSanitizer.escapeHtml(pt)}</li>")
                sb.append("</ul></div>")
                sb.append("<div class=\"pyq-blank-ans\">$ansPrefix ________________________________</div>")
                sb.append("</div>")
            }
        }

        return sb.toString()
    }

    private fun buildExpected2027Html(
        ch: ChapterModel,
        isUrdu: Boolean,
        useEnglish: Boolean,
        state: PrintOptimizerState
    ): String {
        if (!state.includeExpected2027) return ""
        val exp = ch.expected2027 ?: return ""
        if (exp.mcqs.isEmpty() && exp.shortQuestions.isEmpty() && exp.longQuestions.isEmpty()) return ""

        val sb = StringBuilder()
        val banner = when {
            isUrdu -> "🎯 2027 بورڈ متوقع / انتہائی اہم سوالات (2027 High-Probability)"
            useEnglish -> "🎯 2027 Board Expected / High-Probability Questions"
            else -> "🎯 2027 बोर्ड संभावित / अति-महत्वपूर्ण प्रश्न (2027 Expected)"
        }
        val ansPrefix = when {
            isUrdu -> "جواب:"
            useEnglish -> "Ans:"
            else -> "उत्तर:"
        }
        val labels = if (isUrdu) listOf("(الف)", "(ب)", "(ج)", "(د)") else listOf("(A)", "(B)", "(C)", "(D)")
        sb.append("<h2 class=\"sec-banner expected-2027-banner\" data-section=\"expected2027\" data-pdf-block data-pdf-keep-with-next=\"true\">$banner</h2>")

        for ((idx, m) in exp.mcqs.withIndex()) {
            val qText = if (useEnglish && m.questionEn.isNotBlank()) m.questionEn else m.question
            val optsList = if (useEnglish && m.optionsEn.size >= 2) m.optionsEn else m.options
            val expText = if (useEnglish && m.explanationEn.isNotBlank()) m.explanationEn else m.explanation
            val tag = if (isUrdu) "متوقع MCQ" else "2027 MCQ"
            sb.append("<div class=\"pyq-item expected-2027-item\" data-pool=\"exp2027\" data-correct-idx=\"${m.correctIndex}\" data-section=\"expected2027\" data-pdf-block>")
            sb.append("<div class=\"pyq-q\"><strong>$tag ${idx + 1}.</strong> ${PrintMathSanitizer.escapeHtml(qText)} <span class=\"yr-tag\" dir=\"ltr\">[2027 Expected]</span></div>")
            sb.append("<div class=\"pyq-opts\">")
            for ((oIdx, opt) in optsList.withIndex()) {
                val lbl = labels.getOrElse(oIdx) { "(${oIdx + 1})" }
                sb.append("<span><strong>$lbl</strong> ${PrintMathSanitizer.escapeHtml(opt)}</span>")
            }
            sb.append("</div>")
            val ansLbl = labels.getOrElse(m.correctIndex) { labels.firstOrNull() ?: "" }
            val ansTxt = optsList.getOrElse(m.correctIndex) { "" }
            sb.append("<div class=\"pyq-direct-ans\"><strong>$ansPrefix $ansLbl ${PrintMathSanitizer.escapeHtml(ansTxt)}</strong>")
            if (expText.isNotBlank()) sb.append(" — ${PrintMathSanitizer.escapeHtml(expText)}")
            sb.append("</div><div class=\"pyq-blank-ans\">$ansPrefix __________</div></div>")
        }

        for ((idx, s) in exp.shortQuestions.withIndex()) {
            val qText = if (useEnglish && s.questionEn.isNotBlank()) s.questionEn else s.question
            val pts = if (useEnglish && s.answerPointsEn.isNotEmpty()) s.answerPointsEn else s.answerPoints
            val tag = if (isUrdu) "متوقع مختصر (2M)" else "2027 Short (2M)"
            sb.append("<div class=\"pyq-subj-item expected-2027-item\" data-section=\"expected2027\" data-pdf-block>")
            sb.append("<div class=\"pyq-q\"><strong>$tag ${idx + 1}.</strong> ${PrintMathSanitizer.escapeHtml(qText)} <span class=\"yr-tag\" dir=\"ltr\">[2027 Expected]</span></div>")
            sb.append("<div class=\"pyq-direct-ans\"><ul class=\"pyq-ans-list\">")
            for (pt in pts) sb.append("<li>${PrintMathSanitizer.escapeHtml(pt)}</li>")
            sb.append("</ul></div><div class=\"pyq-blank-ans\">$ansPrefix ________________________________</div></div>")
        }

        for ((idx, l) in exp.longQuestions.withIndex()) {
            val qText = if (useEnglish && l.questionEn.isNotBlank()) l.questionEn else l.question
            val pts = if (useEnglish && l.answerPointsEn.isNotEmpty()) l.answerPointsEn else l.answerPoints
            val tag = if (isUrdu) "متوقع طویل (5M)" else "2027 Long (5M)"
            sb.append("<div class=\"pyq-subj-item expected-2027-item\" data-section=\"expected2027\" data-pdf-block>")
            sb.append("<div class=\"pyq-q\"><strong>$tag ${idx + 1}.</strong> ${PrintMathSanitizer.escapeHtml(qText)} <span class=\"yr-tag\" dir=\"ltr\">[2027 Expected]</span></div>")
            sb.append("<div class=\"pyq-direct-ans\"><ul class=\"pyq-ans-list\">")
            for (pt in pts) sb.append("<li>${PrintMathSanitizer.escapeHtml(pt)}</li>")
            sb.append("</ul></div><div class=\"pyq-blank-ans\">$ansPrefix ________________________________</div></div>")
        }

        return sb.toString()
    }

}
