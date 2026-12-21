package com.bseb.revisionnotes

enum class ExportScope {
    SINGLE,
    UNIT,
    CUSTOM,
    BOOK
}

enum class InkMode(val cssClass: String) {
    FULL_COLOR(""),
    ECO_COLOR("eco-color-mode"),
    PURE_BW("bw-mode")
}

enum class PageOrientation(val widthMm: Int, val heightMm: Int, val cssSize: String) {
    PORTRAIT(210, 297, "A4 portrait"),
    LANDSCAPE(297, 210, "A4 landscape")
}

data class PrintOptimizerState(
    val fontSizePx: Float = 11.5f,
    val lineHeight: Float = 1.4f,
    val marginMm: Int = 8,
    val columnCount: Int = 2,
    val orientation: PageOrientation = PageOrientation.PORTRAIT,
    val inkMode: InkMode = InkMode.FULL_COLOR,
    val hideAnswers: Boolean = false,
    val includeTheory: Boolean = true,
    val includeDiagrams: Boolean = true,
    val includeTables: Boolean = true,
    val includeVvi: Boolean = true,
    val includeObjectivePyqs: Boolean = true,
    val includeShortPyqs: Boolean = true,
    val includeLongPyqs: Boolean = true,
    val includePageHeader: Boolean = true,
    val realPhysicalScale: Boolean = false,
    val studentFooterLabel: String = "",
    val includeFormulas: Boolean = true,
    val includeUnitsDimensions: Boolean = true,
    val useHandwrittenFont: Boolean = false,
    val pyqFilterMode: PyqFilterMode = PyqFilterMode.ALL,
    val studyMedium: StudyMedium = StudyMedium.HINDI,
    val includeExpected2027: Boolean = true,
    val includeSolvedExamples: Boolean = true
) {
    val isLandscape: Boolean
        get() = orientation == PageOrientation.LANDSCAPE

    val effectiveColumns: Int
        get() = when {
            columnCount >= 3 && isLandscape -> 3
            columnCount >= 2 -> 2
            else -> 1
        }
}

data class PrintEstimate(
    val pages: Int,
    val duplexSheets: Int,
    val bwCostInr: Int,
    val colorCostInr: Int
)

data class UnitModel(
    val id: String,
    val roman: String,
    val titleHindi: String,
    val titleEnglish: String,
    val bsebWeightage: String,
    val chapterIds: List<Int>
)

data class ChapterSummaryModel(
    val id: Int,
    val unitId: String,
    val unitLabel: String,
    val titleHindi: String,
    val titleEnglish: String,
    val bsebMarksRange: String,
    val filePath: String = ""
)

data class KeyPointGroupModel(
    val heading: String,
    val points: List<String>
)

data class DefinitionModel(
    val term: String,
    val englishTerm: String,
    val definition: String
)

data class ComparisonTableModel(
    val title: String,
    val headers: List<String>,
    val rows: List<List<String>>
)

data class QuestionVariantModel(
    val question: String,
    val year: String
)

data class McqModel(
    val id: String,
    val year: String,
    val question: String,
    val variants: List<QuestionVariantModel>,
    val options: List<String>,
    val correctIndex: Int,
    val explanation: String,
    val questionEn: String = "",
    val optionsEn: List<String> = emptyList(),
    val explanationEn: String = ""
)

data class SubjectiveModel(
    val id: String,
    val year: String,
    val marks: Int,
    val question: String,
    val variants: List<QuestionVariantModel>,
    val answerPoints: List<String>,
    val questionEn: String = "",
    val answerPointsEn: List<String> = emptyList()
)

data class Expected2027Model(
    val mcqs: List<McqModel> = emptyList(),
    val shortQuestions: List<SubjectiveModel> = emptyList(),
    val longQuestions: List<SubjectiveModel> = emptyList()
)

data class ChapterModel(
    val id: Int,
    val unitId: String,
    val unitLabel: String,
    val titleHindi: String,
    val titleEnglish: String,
    val bsebMarksRange: String,
    val overview: String,
    val keyPointGroups: List<KeyPointGroupModel>,
    val definitions: List<DefinitionModel>,
    val table: ComparisonTableModel?,
    val importantFacts: List<String>,
    val mcqs: List<McqModel>,
    val shortQuestions: List<SubjectiveModel>,
    val longQuestions: List<SubjectiveModel>,
    val fullNotesHtml: String,
    val unitLabelEn: String = "",
    val overviewEn: String = "",
    val keyPointGroupsEn: List<KeyPointGroupModel> = emptyList(),
    val tableEn: ComparisonTableModel? = null,
    val importantFactsEn: List<String> = emptyList(),
    val fullNotesHtmlEn: String = "",
    val expected2027: Expected2027Model? = null
)

data class SubjectSummaryModel(
    val id: String,
    val nameHindi: String,
    val nameEnglish: String,
    val shortCode: String,
    val totalMarksLabel: String,
    val subtitleHindi: String,
    val units: List<UnitModel>,
    val chapterSummaries: List<ChapterSummaryModel>
)

data class SubjectFullModel(
    val id: String,
    val nameHindi: String,
    val nameEnglish: String,
    val shortCode: String,
    val totalMarksLabel: String,
    val subtitleHindi: String,
    val units: List<UnitModel>,
    val chapters: List<ChapterModel>
)
