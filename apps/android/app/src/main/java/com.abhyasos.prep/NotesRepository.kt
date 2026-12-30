package com.abhyasos.prep

import android.content.Context
import android.util.LruCache
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap

/**
 * Offline-first native Kotlin repository loading core indexes from bundled APK assets
 * and non-bundled chapter/bank JSONs from memory cache -> 7-day disk cache ->
 * HTTPS GET /api/content/<relPath> -> stale disk cache -> APK asset fallback.
 */
class NotesRepository(appOrActivityContext: Context) {

    companion object {
        private const val CONTENT_CACHE_DIR = "content_cache"
        private const val API_CACHE_SUBDIR = "api"
        private const val CONTENT_CACHE_TTL_MS = 7L * 24 * 60 * 60 * 1000L
        private const val COUNTDOWN_CACHE_TTL_MS = 6L * 60 * 60 * 1000L
        private const val CONNECT_TIMEOUT_MS = 10_000
        private const val READ_TIMEOUT_MS = 15_000
        private const val MAX_CONTENT_BYTES = 10L * 1024 * 1024L
        private val SAFE_CONTENT_PATH_REGEX = Regex("^[A-Za-z0-9_/-]+\\.json$")
        private val SAFE_SLUG_REGEX = Regex("^[a-z0-9_-]+$")
        private val SAFE_CLASS_KEY_REGEX = Regex("^(class)?[0-9]{1,2}$")
        private val VALID_EXAM_SECTIONS = setOf("notes", "pyqSets", "testSets", "revisionSheets")
        private val VALID_BOARDS = setOf("bseb", "cbse")
        private val VALID_UNDER10_EXAMS = setOf("under10", "jnvst", "olympiad_ntse")
        private val VALID_EXAM_TIERS = setOf("foundation", "competitive", "board")
    }

    private val staleApiCacheFlags = ConcurrentHashMap<String, Boolean>()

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
    fun clearDiskContentCache() {
        staleApiCacheFlags.clear()
        runCatching { File(context.cacheDir, CONTENT_CACHE_DIR).deleteRecursively() }
    }

    fun isApiCacheStale(cacheKey: String): Boolean = staleApiCacheFlags[cacheKey] == true

    /**
     * Fetches the lightweight index of all competitive/entrance/board exams.
     */
    fun fetchExamsIndex(
        tier: String = "",
        classFilter: String = "",
        query: String = ""
    ): String {
        val params = mutableListOf<Pair<String, String>>()
        val cleanTier = tier.trim().lowercase()
        if (cleanTier.isNotEmpty() && cleanTier in VALID_EXAM_TIERS) {
            params.add("tier" to cleanTier)
        }
        val cleanClass = classFilter.trim()
        if (cleanClass.isNotEmpty() && SAFE_CLASS_KEY_REGEX.matches(cleanClass.lowercase())) {
            params.add("class" to cleanClass.lowercase().removePrefix("class"))
        }
        val cleanQuery = query.trim().take(80)
        if (cleanQuery.isNotEmpty()) {
            params.add("q" to cleanQuery)
        }
        val path = buildApiPathWithQuery("/api/exams", params)
        return fetchApiJsonCached(path, "api:exams:$cleanTier:$cleanClass:$cleanQuery", CONTENT_CACHE_TTL_MS)
    }

    /**
     * Fetches exam overview/subject summaries or a filtered section payload for one exam.
     */
    fun fetchExamDetail(
        examId: String,
        section: String = "",
        subject: String = ""
    ): String {
        val cleanExamId = examId.trim().lowercase()
        require(SAFE_SLUG_REGEX.matches(cleanExamId)) { "Invalid exam ID" }
        val params = mutableListOf<Pair<String, String>>()
        val cleanSection = section.trim()
        if (cleanSection.isNotEmpty()) {
            require(cleanSection in VALID_EXAM_SECTIONS) { "Invalid exam section" }
            params.add("section" to cleanSection)
        }
        val cleanSubject = subject.trim().lowercase()
        if (cleanSubject.isNotEmpty()) {
            require(SAFE_SLUG_REGEX.matches(cleanSubject)) { "Invalid subject ID" }
            params.add("subject" to cleanSubject)
        }
        val path = buildApiPathWithQuery("/api/exams/$cleanExamId", params)
        return fetchApiJsonCached(path, "api:exam:$cleanExamId:$cleanSection:$cleanSubject", CONTENT_CACHE_TTL_MS)
    }

    /**
     * Fetches a single chapter note slice for an exam and subject.
     */
    fun fetchExamChapter(
        examId: String,
        subject: String,
        chapterId: Int
    ): String {
        val cleanExamId = examId.trim().lowercase()
        val cleanSubject = subject.trim().lowercase()
        require(SAFE_SLUG_REGEX.matches(cleanExamId)) { "Invalid exam ID" }
        require(SAFE_SLUG_REGEX.matches(cleanSubject)) { "Invalid subject ID" }
        require(chapterId in 1..200) { "Invalid chapter ID" }
        val path = buildApiPathWithQuery(
            "/api/exams/$cleanExamId/chapter",
            listOf("subject" to cleanSubject, "chapter" to chapterId.toString())
        )
        return fetchApiJsonCached(path, "api:exam_ch:$cleanExamId:$cleanSubject:$chapterId", CONTENT_CACHE_TTL_MS)
    }

    /**
     * Fetches active 2027 countdown timers sorted by upcoming exam date (6-hour TTL).
     */
    fun fetchCountdownTimers(
        classFilter: String = "",
        examId: String = ""
    ): String {
        val params = mutableListOf<Pair<String, String>>()
        val cleanClass = classFilter.trim()
        if (cleanClass.isNotEmpty() && SAFE_CLASS_KEY_REGEX.matches(cleanClass.lowercase())) {
            params.add("class" to cleanClass.lowercase().removePrefix("class"))
        }
        val cleanExamId = examId.trim().lowercase()
        if (cleanExamId.isNotEmpty()) {
            require(SAFE_SLUG_REGEX.matches(cleanExamId)) { "Invalid exam ID" }
            params.add("examId" to cleanExamId)
        }
        val path = buildApiPathWithQuery("/api/countdowns", params)
        return fetchApiJsonCached(path, "api:countdowns:$cleanClass:$cleanExamId", COUNTDOWN_CACHE_TTL_MS)
    }

    /**
     * Fetches the lightweight revision index across board chapters.
     */
    fun fetchRevisionIndex(
        board: String = "",
        classKey: String = "",
        subject: String = ""
    ): String {
        val params = mutableListOf<Pair<String, String>>()
        val cleanBoard = board.trim().lowercase()
        if (cleanBoard.isNotEmpty()) {
            require(cleanBoard in VALID_BOARDS) { "Invalid board" }
            params.add("board" to cleanBoard)
        }
        val cleanClass = classKey.trim().lowercase()
        if (cleanClass.isNotEmpty()) {
            require(SAFE_CLASS_KEY_REGEX.matches(cleanClass)) { "Invalid class key" }
            params.add("class" to cleanClass)
        }
        val cleanSubject = subject.trim().lowercase()
        if (cleanSubject.isNotEmpty()) {
            require(SAFE_SLUG_REGEX.matches(cleanSubject)) { "Invalid subject ID" }
            params.add("subject" to cleanSubject)
        }
        val path = buildApiPathWithQuery("/api/revision", params)
        return fetchApiJsonCached(path, "api:revision:$cleanBoard:$cleanClass:$cleanSubject", CONTENT_CACHE_TTL_MS)
    }

    /**
     * Fetches a single lightweight board chapter revision extract.
     */
    fun fetchRevisionChapter(
        board: String,
        classKey: String,
        subject: String,
        chapterId: Int
    ): String {
        val cleanBoard = board.trim().lowercase()
        val cleanClass = classKey.trim().lowercase()
        val cleanSubject = subject.trim().lowercase()
        require(cleanBoard in VALID_BOARDS) { "Invalid board" }
        require(SAFE_CLASS_KEY_REGEX.matches(cleanClass)) { "Invalid class key" }
        require(SAFE_SLUG_REGEX.matches(cleanSubject)) { "Invalid subject ID" }
        require(chapterId in 1..200) { "Invalid chapter ID" }
        val path = buildApiPathWithQuery(
            "/api/revision/chapter",
            listOf(
                "board" to cleanBoard,
                "class" to cleanClass,
                "subject" to cleanSubject,
                "id" to chapterId.toString()
            )
        )
        return fetchApiJsonCached(
            path,
            "api:revision_ch:$cleanBoard:$cleanClass:$cleanSubject:$chapterId",
            CONTENT_CACHE_TTL_MS
        )
    }

    /**
     * Fetches the Under-10 / JNVST / Olympiad-NTSE split PYQ chapter index.
     */
    fun fetchUnder10PyqIndex(
        exam: String = "under10",
        classKey: String = "",
        subject: String = ""
    ): String {
        val cleanExam = exam.trim().lowercase().ifEmpty { "under10" }
        require(cleanExam in VALID_UNDER10_EXAMS) { "Invalid under10 exam filter" }
        val params = mutableListOf("exam" to cleanExam)
        val cleanClass = classKey.trim().lowercase()
        if (cleanClass.isNotEmpty()) {
            require(SAFE_CLASS_KEY_REGEX.matches(cleanClass)) { "Invalid class key" }
            params.add("class" to cleanClass)
        }
        val cleanSubject = subject.trim().lowercase()
        if (cleanSubject.isNotEmpty()) {
            require(SAFE_SLUG_REGEX.matches(cleanSubject)) { "Invalid subject ID" }
            params.add("subject" to cleanSubject)
        }
        val path = buildApiPathWithQuery("/api/pyq/under10", params)
        return fetchApiJsonCached(path, "api:under10:$cleanExam:$cleanClass:$cleanSubject", CONTENT_CACHE_TTL_MS)
    }

    /**
     * Fetches one Under-10 / JNVST / Olympiad-NTSE chapter PYQ set.
     */
    fun fetchUnder10PyqChapter(
        classKey: String,
        subject: String,
        chapterId: Int,
        exam: String = "under10"
    ): String {
        val cleanExam = exam.trim().lowercase().ifEmpty { "under10" }
        val cleanClass = classKey.trim().lowercase()
        val cleanSubject = subject.trim().lowercase()
        require(cleanExam in VALID_UNDER10_EXAMS) { "Invalid under10 exam filter" }
        require(cleanExam == "olympiad_ntse" || SAFE_CLASS_KEY_REGEX.matches(cleanClass)) { "Invalid class key" }
        if (cleanClass.isNotEmpty()) {
            require(SAFE_CLASS_KEY_REGEX.matches(cleanClass)) { "Invalid class key" }
        }
        require(SAFE_SLUG_REGEX.matches(cleanSubject)) { "Invalid subject ID" }
        require(chapterId in 1..200) { "Invalid chapter ID" }
        val params = mutableListOf(
            "exam" to cleanExam,
            "subject" to cleanSubject,
            "chapter" to chapterId.toString()
        )
        if (cleanClass.isNotEmpty()) {
            params.add("class" to cleanClass)
        }
        val path = buildApiPathWithQuery("/api/pyq/under10/chapter", params)
        return fetchApiJsonCached(
            path,
            "api:under10_ch:$cleanExam:$cleanClass:$cleanSubject:$chapterId",
            CONTENT_CACHE_TTL_MS
        )
    }

    /**
     * Fetches the canonical tag vocabulary and live question counts.
     */
    fun fetchMetaTags(): String {
        return fetchApiJsonCached("/api/meta/tags", "api:meta:tags", CONTENT_CACHE_TTL_MS)
    }

    @Synchronized
    fun getSubjectsIndexRawJson(): String {
        rawSubjectsIndexJson?.let { return it }
        val offlineIdx = OfflineClassContentManager.offlineFileFor(context, "subjects_index.json")
        if (offlineIdx != null && offlineIdx.isFile && offlineIdx.length() > 20L) {
            val offlineText = runCatching { offlineIdx.readText(Charsets.UTF_8) }.getOrNull()
            if (!offlineText.isNullOrBlank() && isValidJsonPayload(offlineText)) {
                rawSubjectsIndexJson = offlineText
                return offlineText
            }
        }
        val text = readBundledAsset("notes_data/subjects_index.json")
        rawSubjectsIndexJson = text
        return text
    }

    fun getModelPapersRawJson(subjectId: String? = null): String {
        if (subjectId == null) {
            val offlineIdx = OfflineClassContentManager.offlineFileFor(context, "model_papers/index.json")
            if (offlineIdx != null && offlineIdx.isFile && offlineIdx.length() > 2L) {
                val offlineText = runCatching { offlineIdx.readText(Charsets.UTF_8) }.getOrNull()
                if (!offlineText.isNullOrBlank() && isValidJsonPayload(offlineText)) return offlineText
            }
            return readBundledAsset("notes_data/model_papers/index.json")
        }
        require(SAFE_SLUG_REGEX.matches(subjectId)) { "Invalid subject ID" }
        return readContentJson("model:$subjectId", "model_papers/$subjectId.json")
    }

    fun getModelPaperRawJson(paperId: String): String {
        require(SAFE_SLUG_REGEX.matches(paperId)) { "Invalid model paper ID" }
        val index = JSONArray(readBundledAsset("notes_data/model_papers/index.json"))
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

    fun getPracticeBankRawJson(subjectId: String): String {
        require(SAFE_SLUG_REGEX.matches(subjectId)) { "Invalid subject ID" }
        return readContentJson("practice:$subjectId", "practice_bank/$subjectId.json")
    }

    fun getNeetJeeBankRawJson(packId: String): String {
        require(SAFE_SLUG_REGEX.matches(packId)) { "Invalid pack ID" }
        return readContentJson("neetjee:$packId", "neet_jee_bank/$packId.json")
    }

    fun getSubjectRawJson(subjectId: String, chapterIds: Set<Int>? = null): String {
        require(SAFE_SLUG_REGEX.matches(subjectId)) { "Invalid subject ID" }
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

    fun getSubjectFull(subjectId: String, chapterIds: Set<Int>? = null): SubjectFullModel {
        require(SAFE_SLUG_REGEX.matches(subjectId)) { "Invalid subject ID" }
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
        val path = chapter.filePath.takeIf { isSafeContentRelPath(it) }
            ?: "$subjectId/ch${chapter.id.toString().padStart(2, '0')}.json"
        return readContentJson("chapter:$subjectId:${chapter.id}", path)
    }

    private fun isSafeContentRelPath(relPath: String): Boolean {
        if (relPath.isEmpty() || relPath.length > 180) return false
        if (relPath.startsWith("/") || relPath.contains("..") || relPath.contains("\\") || relPath.contains("\u0000") || relPath.contains("//")) {
            return false
        }
        if (!SAFE_CONTENT_PATH_REGEX.matches(relPath)) return false
        val segments = relPath.split("/")
        return segments.all { seg -> seg.isNotEmpty() && !seg.startsWith(".") && !seg.startsWith("_") }
    }

    private fun readContentJson(cacheKey: String, safeRelPath: String): String {
        require(isSafeContentRelPath(safeRelPath)) { "Invalid content path" }
        assetCache.get(cacheKey)?.let { return it }

        val permanentOffline = OfflineClassContentManager.offlineFileFor(context, safeRelPath)
        permanentOffline?.let { readDiskCache(it, 0L) }?.let { offlineJson ->
            assetCache.put(cacheKey, offlineJson)
            return offlineJson
        }

        val diskFile = diskCacheFileFor(safeRelPath)
        diskFile?.let { readDiskCache(it, CONTENT_CACHE_TTL_MS) }?.let { cached ->
            assetCache.put(cacheKey, cached)
            return cached
        }

        fetchRemoteContentJson(safeRelPath)?.let { fetched ->
            diskFile?.let { writeDiskCacheAtomic(it, fetched) }
            assetCache.put(cacheKey, fetched)
            return fetched
        }

        diskFile?.let { readDiskCache(it, 0L) }?.let { stale ->
            assetCache.put(cacheKey, stale)
            return stale
        }

        return readBundledAsset("notes_data/$safeRelPath").also { assetCache.put(cacheKey, it) }
    }

    private fun diskCacheFileFor(safeRelPath: String): File? = runCatching {
        val root = File(context.cacheDir, CONTENT_CACHE_DIR)
        val target = File(root, safeRelPath)
        val rootCanon = root.canonicalPath
        val targetCanon = target.canonicalPath
        if (targetCanon.startsWith(rootCanon + File.separator)) target else null
    }.getOrNull()

    private fun readDiskCache(file: File, maxAgeMs: Long): String? {
        if (!file.isFile || !file.canRead()) return null
        if (maxAgeMs > 0L && (System.currentTimeMillis() - file.lastModified()) > maxAgeMs) return null
        val len = file.length()
        if (len <= 0L || len > MAX_CONTENT_BYTES) return null
        return runCatching {
            val text = file.readText(Charsets.UTF_8)
            if (isValidJsonPayload(text)) {
                text
            } else {
                file.delete()
                null
            }
        }.getOrNull()
    }

    private fun writeDiskCacheAtomic(target: File, jsonText: String) {
        val parent = target.parentFile ?: return
        val tmp = File(parent, "${target.name}.tmp.${System.nanoTime()}")
        try {
            if (!parent.exists() && !parent.mkdirs()) return
            tmp.writeText(jsonText, Charsets.UTF_8)
            if (!tmp.renameTo(target)) {
                if (target.exists()) target.delete()
                if (!tmp.renameTo(target)) {
                    tmp.delete()
                }
            }
        } catch (_: Exception) {
            tmp.delete()
        }
    }

    private fun isValidJsonPayload(raw: String): Boolean {
        var idx = 0
        while (idx < raw.length && raw[idx].isWhitespace()) idx++
        if (idx >= raw.length) return false
        val first = raw[idx]
        if (first != '{' && first != '[') return false
        return try {
            if (first == '{') JSONObject(raw) else JSONArray(raw)
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun isSafeApiPath(apiPath: String): Boolean {
        if (apiPath.isEmpty() || apiPath.length > 512) return false
        if (!apiPath.startsWith("/api/")) return false
        if (apiPath.contains("..") || apiPath.contains("\\") || apiPath.contains("\u0000") || apiPath.contains("#")) {
            return false
        }
        return apiPath.none { ch -> ch.code < 0x20 || ch.code == 0x7F }
    }

    private fun buildApiPathWithQuery(basePath: String, params: List<Pair<String, String>>): String {
        if (params.isEmpty()) return basePath
        val query = params.joinToString("&") { (k, v) ->
            "${URLEncoder.encode(k, "UTF-8")}=${URLEncoder.encode(v, "UTF-8")}"
        }
        return "$basePath?$query"
    }

    private fun apiDiskCacheFileFor(cacheKey: String): File? = runCatching {
        val digest = MessageDigest.getInstance("SHA-256")
            .digest(cacheKey.toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it) }
        val root = File(context.cacheDir, "$CONTENT_CACHE_DIR/$API_CACHE_SUBDIR")
        val target = File(root, "$digest.json")
        val rootCanon = root.canonicalPath
        val targetCanon = target.canonicalPath
        if (targetCanon.startsWith(rootCanon + File.separator)) target else null
    }.getOrNull()

    private fun fetchApiJsonCached(apiPath: String, cacheKey: String, ttlMs: Long): String {
        require(isSafeApiPath(apiPath)) { "Invalid API path" }
        val urlStr = "${AdminPanelManager.PHP_BASE_URL}$apiPath"
        require(urlStr.startsWith("https://", ignoreCase = true)) { "HTTPS is required" }

        val diskFile = apiDiskCacheFileFor(cacheKey)
        // Return memory cache immediately when the backing disk copy is still within TTL.
        assetCache.get(cacheKey)?.let { cachedMem ->
            val memFresh = diskFile == null ||
                (diskFile.isFile && (ttlMs <= 0L || (System.currentTimeMillis() - diskFile.lastModified()) <= ttlMs))
            if (memFresh) {
                staleApiCacheFlags[cacheKey] = false
                return cachedMem
            }
        }
        diskFile?.let { readDiskCache(it, ttlMs) }?.let { cached ->
            staleApiCacheFlags[cacheKey] = false
            assetCache.put(cacheKey, cached)
            return cached
        }

        performHttpsGet(urlStr)?.let { fetched ->
            staleApiCacheFlags[cacheKey] = false
            diskFile?.let { writeDiskCacheAtomic(it, fetched) }
            assetCache.put(cacheKey, fetched)
            return fetched
        }

        diskFile?.let { readDiskCache(it, 0L) }?.let { stale ->
            staleApiCacheFlags[cacheKey] = true
            assetCache.put(cacheKey, stale)
            return stale
        }

        staleApiCacheFlags[cacheKey] = false
        return ""
    }

    private fun fetchRemoteContentJson(safeRelPath: String): String? {
        val urlStr = "${AdminPanelManager.PHP_BASE_URL}/api/content/$safeRelPath"
        return performHttpsGet(urlStr)
    }

    private fun performHttpsGet(urlStr: String): String? {
        if (!urlStr.startsWith("https://", ignoreCase = true)) return null
        val conn = runCatching {
            URL(urlStr).openConnection() as? HttpURLConnection
        }.getOrNull() ?: return null
        return try {
            conn.requestMethod = "GET"
            conn.instanceFollowRedirects = false
            conn.connectTimeout = CONNECT_TIMEOUT_MS
            conn.readTimeout = READ_TIMEOUT_MS
            conn.setRequestProperty("Accept", "application/json")
            if (conn.responseCode !in 200..299) return null
            if (conn.contentLengthLong > MAX_CONTENT_BYTES) return null
            val out = ByteArrayOutputStream()
            conn.inputStream.use { input ->
                val buf = ByteArray(8192)
                var total = 0L
                while (true) {
                    val read = input.read(buf)
                    if (read == -1) break
                    total += read
                    if (total > MAX_CONTENT_BYTES) return null
                    out.write(buf, 0, read)
                }
            }
            val body = out.toString(Charsets.UTF_8.name())
            if (isValidJsonPayload(body)) body else null
        } catch (_: Exception) {
            null
        } finally {
            conn.disconnect()
        }
    }

    private fun readBundledAsset(assetPath: String): String {
        context.assets.open(assetPath).use { stream ->
            BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { reader ->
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
