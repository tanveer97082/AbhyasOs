package com.bseb.revisionnotes

import android.content.Context
import android.util.LruCache
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader

/**
 * 100% Offline-first native Kotlin repository loading all 7 Bihar Board Class 12 subjects
 * (Biology, Physics, Chemistry, Mathematics, Hindi, English, Urdu) plus Official BSEB
 * 2018-2026 Model Papers from verified OTA bundle overrides or bundled Android assets.
 */
class NotesRepository(appOrActivityContext: Context) {

    private val context: Context = appOrActivityContext.applicationContext
    // 12 MB bounded cache sized in KB so large chapter JSONs cannot OOM the heap.
    private val assetCache = object : LruCache<String, String>(12 * 1024) {
        override fun sizeOf(key: String, value: String): Int =
            ((value.length * 2) / 1024).coerceAtLeast(1)
    }
    private var indexCache: List<SubjectSummaryModel>? = null
    private var rawSubjectsIndexJson: String? = null

    @Synchronized
    fun clearCache() {
        assetCache.evictAll()
        indexCache = null
        rawSubjectsIndexJson = null
    }

    @Synchronized
    fun getSubjectsIndexRawJson(): String {
        rawSubjectsIndexJson?.let { return it }
        val text = readAsset("notes_data/subjects_index.json")
        rawSubjectsIndexJson = text
        return text
    }

    @Synchronized
    fun getModelPapersRawJson(subjectId: String? = null): String {
        if (subjectId == null) return readAsset("notes_data/model_papers/index.json")
        require(subjectId.matches(Regex("[a-z0-9_-]+"))) { "Invalid subject ID" }
        return readCachedAsset("model:$subjectId", "notes_data/model_papers/$subjectId.json")
    }

    @Synchronized
    fun getModelPaperRawJson(paperId: String): String {
        require(paperId.matches(Regex("[a-z0-9_-]+"))) { "Invalid model paper ID" }
        val index = JSONArray(readAsset("notes_data/model_papers/index.json"))
        var subjectId: String? = null
        for (i in 0 until index.length()) {
            val paper = index.optJSONObject(i) ?: continue
            if (paper.optString("id") == paperId) {
                subjectId = paper.optString("subjectId").takeIf { it.isNotBlank() }
                break
            }
        }
        val foundSubject = subjectId ?: throw IllegalArgumentException("Unknown model paper")
        val papers = JSONArray(getModelPapersRawJson(foundSubject))
        for (i in 0 until papers.length()) {
            val paper = papers.optJSONObject(i) ?: continue
            if (paper.optString("id") == paperId) return paper.toString()
        }
        throw IllegalStateException("Model paper is missing from its subject bank")
    }

    @Synchronized
    fun getPracticeBankRawJson(subjectId: String): String {
        require(subjectId.matches(Regex("[a-z0-9_-]+"))) { "Invalid subject ID" }
        return readCachedAsset("practice:$subjectId", "notes_data/practice_bank/$subjectId.json")
    }

    @Synchronized
    fun getSubjectRawJson(subjectId: String, chapterIds: Set<Int>? = null): String {
        require(subjectId.matches(Regex("[a-z0-9_-]+"))) { "Invalid subject ID" }
        val summary = getSubjectSummaries().firstOrNull { it.id == subjectId }
            ?: throw IllegalArgumentException("Unknown subject")
        val result = subjectMetadataJson(summary)
        val requestedIds = chapterIds ?: summary.chapterSummaries.map { it.id }.toSet()
        val chapters = JSONArray()
        for (chapter in summary.chapterSummaries) {
            if (chapter.id !in requestedIds) continue
            chapters.put(JSONObject(readChapterJson(summary.id, chapter)))
        }
        result.put("chapters", chapters)
        return result.toString()
    }

    @Synchronized
    fun getSubjectSummaries(): List<SubjectSummaryModel> {
        indexCache?.let { return it }
        val jsonText = getSubjectsIndexRawJson()
        val arr = JSONArray(jsonText)
        val result = mutableListOf<SubjectSummaryModel>()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            result.add(
                SubjectSummaryModel(
                    id = obj.optString("id", obj.optString("i")),
                    nameHindi = obj.optString("nameHindi", obj.optString("h")),
                    nameEnglish = obj.optString("nameEnglish", obj.optString("e")),
                    shortCode = obj.optString("shortCode", obj.optString("s")),
                    totalMarksLabel = obj.optString("totalMarksLabel", obj.optString("t")),
                    subtitleHindi = obj.optString("subtitleHindi", obj.optString("u")),
                    units = parseUnits(obj.optJSONArray("units") ?: obj.optJSONArray("r")),
                    chapterSummaries = parseChapterSummaries(
                        obj.optJSONArray("chapterSummaries") ?: obj.optJSONArray("c")
                    )
                )
            )
        }
        indexCache = result
        return result
    }

    @Synchronized
    fun getSubjectFull(subjectId: String, chapterIds: Set<Int>? = null): SubjectFullModel {
        require(subjectId.matches(Regex("[a-z0-9_-]+"))) { "Invalid subject ID" }
        val summary = getSubjectSummaries().firstOrNull { it.id == subjectId }
            ?: throw IllegalArgumentException("Unknown subject")
        val requestedIds = chapterIds ?: summary.chapterSummaries.map { it.id }.toSet()
        val chapters = summary.chapterSummaries
            .filter { it.id in requestedIds }
            .mapNotNull { chapter -> runCatching { parseChapter(JSONObject(readChapterJson(subjectId, chapter))) }.getOrNull() }

        return SubjectFullModel(
            id = summary.id,
            nameHindi = summary.nameHindi,
            nameEnglish = summary.nameEnglish,
            shortCode = summary.shortCode,
            totalMarksLabel = summary.totalMarksLabel,
            subtitleHindi = summary.subtitleHindi,
            units = summary.units,
            chapters = chapters
        )
    }

    private fun subjectMetadataJson(summary: SubjectSummaryModel) = JSONObject().apply {
        put("id", summary.id)
        put("nameHindi", summary.nameHindi)
        put("nameEnglish", summary.nameEnglish)
        put("shortCode", summary.shortCode)
        put("totalMarksLabel", summary.totalMarksLabel)
        put("subtitleHindi", summary.subtitleHindi)
        put("units", JSONArray().apply {
            summary.units.forEach { unit ->
                put(JSONObject().apply {
                    put("id", unit.id)
                    put("roman", unit.roman)
                    put("titleHindi", unit.titleHindi)
                    put("titleEnglish", unit.titleEnglish)
                    put("bsebWeightage", unit.bsebWeightage)
                    put("chapterIds", JSONArray(unit.chapterIds))
                })
            }
        })
    }

    private fun readChapterJson(subjectId: String, chapter: ChapterSummaryModel): String {
        val path = chapter.filePath.takeIf { it.matches(Regex("[a-z0-9_/-]+\\.json")) }
            ?: "$subjectId/ch${chapter.id.toString().padStart(2, '0')}.json"
        return readCachedAsset("chapter:$subjectId:${chapter.id}", "notes_data/$path")
    }

    private fun readCachedAsset(key: String, assetPath: String): String =
        assetCache.get(key) ?: readAsset(assetPath).also { assetCache.put(key, it) }

    private fun bundleIdForPath(assetPath: String): String? {
        // Mirrors portal JS portalBundleIdForPath (bundle catalog grouping).
        val rel = assetPath.removePrefix("notes_data/")
        if (rel == assetPath) return null
        val seg = rel.substringBefore('/')
        val coreFiles = setOf(
            "subjects_index.json", "topic_taxonomy.json", "jee_official_feed.json",
            "neet_official_feed.json", "bseb_2027_notices.json", "official_ebooks.json"
        )
        if (rel in coreFiles) return "core"
        if (seg == "class12" || seg == "biology" || seg == "chemistry" || seg == "physics" ||
            seg == "mathematics" || seg == "english" || seg == "hindi" || seg == "urdu" ||
            rel == "subject_physics.json"
        ) return "class12"
        return when (seg) {
            "practice_bank" -> "practice-bank"
            "model_papers" -> "model-papers"
            "neet_jee_bank" -> "neet-jee-bank"
            "class6", "class7", "class8", "class9", "class10", "class11", "class12cbse" -> seg
            else -> null
        }
    }

    private fun readAsset(assetPath: String): String {
        // B5b seed-shrink: downloaded class packs in app-data take precedence;
        // bundled assets are now core-only plus whatever shipped in this APK.
        val bundleId = bundleIdForPath(assetPath)
        if (bundleId != null) {
            ClassBundleManager.readBundleText(context, bundleId, assetPath)?.let { return it }
        }
        context.assets.open(assetPath).use { stream ->
            java.io.BufferedReader(java.io.InputStreamReader(stream, Charsets.UTF_8)).use { reader ->
                return reader.readText()
            }
        }
    }

    private fun parseUnits(arr: JSONArray?): List<UnitModel> {
        if (arr == null) return emptyList()
        val list = mutableListOf<UnitModel>()
        for (i in 0 until arr.length()) {
            val u = arr.optJSONObject(i)
            val compact = arr.optJSONArray(i)
            if (u == null && (compact == null || compact.length() < 6)) continue
            val idsArr = u?.optJSONArray("chapterIds") ?: compact?.optJSONArray(5)
            val chIds = mutableListOf<Int>()
            if (idsArr != null) {
                for (j in 0 until idsArr.length()) {
                    chIds.add(idsArr.optInt(j))
                }
            }
            list.add(
                UnitModel(
                    id = u?.optString("id") ?: compact?.optString(0).orEmpty(),
                    roman = u?.optString("roman") ?: compact?.optString(1).orEmpty(),
                    titleHindi = u?.optString("titleHindi") ?: compact?.optString(2).orEmpty(),
                    titleEnglish = u?.optString("titleEnglish") ?: compact?.optString(3).orEmpty(),
                    bsebWeightage = u?.optString("bsebWeightage") ?: compact?.optString(4).orEmpty(),
                    chapterIds = chIds
                )
            )
        }
        return list
    }

    private fun parseChapterSummaries(arr: JSONArray?): List<ChapterSummaryModel> {
        if (arr == null) return emptyList()
        val list = mutableListOf<ChapterSummaryModel>()
        for (i in 0 until arr.length()) {
            val c = arr.optJSONObject(i) ?: continue
            list.add(
                ChapterSummaryModel(
                    id = c.optInt("id", c.optInt("i")),
                    unitId = c.optString("unitId", c.optString("u")),
                    unitLabel = c.optString("unitLabel", c.optString("l")),
                    titleHindi = c.optString("titleHindi", c.optString("h")),
                    titleEnglish = c.optString("titleEnglish", c.optString("e")),
                    bsebMarksRange = c.optString("bsebMarksRange", c.optString("m")),
                    filePath = c.optString("file", c.optString("f"))
                )
            )
        }
        return list
    }

    private fun parseChapter(c: JSONObject) = ChapterModel(
        id = c.optInt("id"),
        unitId = c.optString("unitId"),
        unitLabel = c.optString("unitLabel"),
        titleHindi = c.optString("titleHindi"),
        titleEnglish = c.optString("titleEnglish"),
        bsebMarksRange = c.optString("bsebMarksRange"),
        overview = c.optString("overview"),
        keyPointGroups = parseKeyPointGroups(c.optJSONArray("keyPointGroups")),
        definitions = parseDefinitions(c.optJSONArray("definitions")),
        table = parseTable(c.optJSONObject("table")),
        importantFacts = parseStringList(c.optJSONArray("importantFacts")),
        mcqs = parseMcqs(c.optJSONArray("mcqs")),
        shortQuestions = parseSubjectives(c.optJSONArray("shortQuestions"), 2),
        longQuestions = parseSubjectives(c.optJSONArray("longQuestions"), 5),
        fullNotesHtml = c.optString("fullNotesHtml", ""),
        unitLabelEn = c.optString("unitLabelEn", ""),
        overviewEn = c.optString("overviewEn", ""),
        keyPointGroupsEn = parseKeyPointGroups(c.optJSONArray("keyPointGroupsEn")),
        tableEn = parseTable(c.optJSONObject("tableEn")),
        importantFactsEn = parseStringList(c.optJSONArray("importantFactsEn")),
        fullNotesHtmlEn = c.optString("fullNotesHtmlEn", ""),
        expected2027 = parseExpected2027(c.optJSONObject("expected2027"))
    )

    private fun parseExpected2027(obj: JSONObject?): Expected2027Model? {
        if (obj == null) return null
        val mcqs = parseMcqs(obj.optJSONArray("mcqs"))
        val shorts = parseSubjectives(obj.optJSONArray("shortQuestions"), 2)
        val longs = parseSubjectives(obj.optJSONArray("longQuestions"), 5)
        if (mcqs.isEmpty() && shorts.isEmpty() && longs.isEmpty()) return null
        return Expected2027Model(mcqs = mcqs, shortQuestions = shorts, longQuestions = longs)
    }

    private fun parseKeyPointGroups(arr: JSONArray?): List<KeyPointGroupModel> {
        if (arr == null) return emptyList()
        val list = mutableListOf<KeyPointGroupModel>()
        for (i in 0 until arr.length()) {
            val g = arr.optJSONObject(i) ?: continue
            list.add(
                KeyPointGroupModel(
                    heading = g.optString("heading"),
                    points = parseStringList(g.optJSONArray("points"))
                )
            )
        }
        return list
    }

    private fun parseDefinitions(arr: JSONArray?): List<DefinitionModel> {
        if (arr == null) return emptyList()
        val list = mutableListOf<DefinitionModel>()
        for (i in 0 until arr.length()) {
            val d = arr.optJSONObject(i) ?: continue
            list.add(
                DefinitionModel(
                    term = d.optString("term"),
                    englishTerm = d.optString("englishTerm"),
                    definition = d.optString("definition")
                )
            )
        }
        return list
    }

    private fun parseTable(obj: JSONObject?): ComparisonTableModel? {
        if (obj == null) return null
        val rowsArr = obj.optJSONArray("rows")
        val rows = mutableListOf<List<String>>()
        if (rowsArr != null) {
            for (i in 0 until rowsArr.length()) {
                rows.add(parseStringList(rowsArr.optJSONArray(i)))
            }
        }
        return ComparisonTableModel(
            title = obj.optString("title"),
            headers = parseStringList(obj.optJSONArray("headers")),
            rows = rows
        )
    }

    private fun parseVariants(arr: JSONArray?): List<QuestionVariantModel> {
        if (arr == null) return emptyList()
        val list = mutableListOf<QuestionVariantModel>()
        for (i in 0 until arr.length()) {
            val v = arr.optJSONObject(i) ?: continue
            list.add(
                QuestionVariantModel(
                    question = v.optString("question"),
                    year = v.optString("year")
                )
            )
        }
        return list
    }

    private fun parseMcqs(arr: JSONArray?): List<McqModel> {
        if (arr == null) return emptyList()
        val list = mutableListOf<McqModel>()
        for (i in 0 until arr.length()) {
            val m = arr.optJSONObject(i) ?: continue
            list.add(
                McqModel(
                    id = m.optString("id"),
                    year = m.optString("year"),
                    question = m.optString("question"),
                    variants = parseVariants(m.optJSONArray("variants")),
                    options = parseStringList(m.optJSONArray("options")),
                    correctIndex = m.optInt("correctIndex", 0),
                    explanation = m.optString("explanation"),
                    questionEn = m.optString("questionEn", ""),
                    optionsEn = parseStringList(m.optJSONArray("optionsEn")),
                    explanationEn = m.optString("explanationEn", "")
                )
            )
        }
        return list
    }

    private fun parseSubjectives(arr: JSONArray?, defaultMarks: Int): List<SubjectiveModel> {
        if (arr == null) return emptyList()
        val list = mutableListOf<SubjectiveModel>()
        for (i in 0 until arr.length()) {
            val s = arr.optJSONObject(i) ?: continue
            val ptsHi = parseStringList(s.optJSONArray("answerPoints")).ifEmpty {
                s.optString("answer", "")
                    .split("\n")
                    .map { it.trim() }
                    .filter { it.isNotEmpty() }
            }
            val ptsEn = parseStringList(s.optJSONArray("answerPointsEn")).ifEmpty {
                s.optString("answerEn", "")
                    .split("\n")
                    .map { it.trim() }
                    .filter { it.isNotEmpty() }
            }
            list.add(
                SubjectiveModel(
                    id = s.optString("id"),
                    year = s.optString("year"),
                    marks = s.optInt("marks", defaultMarks),
                    question = s.optString("question"),
                    variants = parseVariants(s.optJSONArray("variants")),
                    answerPoints = ptsHi,
                    questionEn = s.optString("questionEn", ""),
                    answerPointsEn = ptsEn
                )
            )
        }
        return list
    }

    private fun parseStringList(arr: JSONArray?): List<String> {
        if (arr == null) return emptyList()
        val list = mutableListOf<String>()
        for (i in 0 until arr.length()) {
            list.add(arr.optString(i))
        }
        return list
    }
}
