package com.abhyasos.prep

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

data class ClassOfflineScope(
    val classLevel: String,
    val board: String,
    val goalCategory: String,
    val trackId: String,
    val displayLabelEn: String,
    val displayLabelHi: String,
    val activeSubjects: List<SubjectSummaryModel>,
    val allClassSubjects: List<SubjectSummaryModel>
)

data class OfflineDownloadPlan(
    val scope: ClassOfflineScope,
    val includeAllClassSubjects: Boolean,
    val includeEbooks: Boolean,
    val jsonPaths: List<String>,
    val ebookTargets: List<OfflineEbookTarget>,
    val alreadySavedJsonCount: Int,
    val alreadySavedEbookCount: Int
) {
    val totalJsonCount: Int get() = jsonPaths.size
    val totalEbookCount: Int get() = ebookTargets.size
    val totalFilesCount: Int get() = jsonPaths.size + ebookTargets.size
    val alreadySavedTotalCount: Int get() = alreadySavedJsonCount + alreadySavedEbookCount
}

data class OfflineEbookTarget(
    val ebookId: String,
    val title: String,
    val url: String
)

data class OfflineDownloadProgress(
    val completed: Int,
    val total: Int,
    val downloadedBytes: Long,
    val currentLabel: String,
    val failedCount: Int
)

data class OfflineSyncSummary(
    val classLabel: String,
    val lastSyncedMs: Long,
    val savedJsonCount: Int,
    val totalJsonCount: Int,
    val savedBytes: Long
)

data class AppStorageBreakdown(
    val offlineClassFilesCount: Int,
    val offlineClassBytes: Long,
    val ebookPdfCount: Int,
    val ebookPdfBytes: Long,
    val aiModelBytes: Long,
    val tempCacheBytes: Long,
    val customPhotosBytes: Long
) {
    val totalBytes: Long
        get() = offlineClassBytes + ebookPdfBytes + aiModelBytes + tempCacheBytes + customPhotosBytes
}

/**
 * Manages complete per-class offline content downloading and unified storage
 * breakdown for AbhyasOS:
 * - Saves chapter JSONs, practice banks, model papers, topic taxonomy, and
 *   optional NEET/JEE packs into `filesDir/offline_class_content/`.
 * - Optionally downloads verified official NCERT/BSEB E-Book PDFs into
 *   `filesDir/ebooks/`.
 * - Both [NotesRepository] and WebView [MainActivityWebView] read directly from
 *   this permanent offline store so every module works 100% offline.
 */
object OfflineClassContentManager {

    private const val OFFLINE_DIR_NAME = "offline_class_content"
    private const val CONTENT_CACHE_DIR = "content_cache"
    private const val EBOOKS_DIR_NAME = "ebooks"
    private const val AI_MODELS_DIR_NAME = "ai_models"
    private const val CUSTOM_PHOTOS_DIR_NAME = "custom_photos"

    private const val CONNECT_TIMEOUT_MS = 12_000
    private const val READ_TIMEOUT_MS = 25_000
    private const val MAX_JSON_BYTES = 12L * 1024L * 1024L
    private const val MAX_PDF_BYTES = 80L * 1024L * 1024L

    private val SAFE_CONTENT_PATH_REGEX = Regex("^[A-Za-z0-9_/-]+\\.json$")
    private val cancelRequested = AtomicBoolean(false)

    private val ALLOWED_EBOOK_HOSTS = setOf(
        "ncert.nic.in",
        "epathshala.nic.in",
        "biharboardonline.bihar.gov.in",
        "biharboardonline.com",
        "secondary.biharboardonline.com",
        "scert.bihar.gov.in",
        "bstbpc.gov.in",
        "raw.githubusercontent.com",
        "github.com",
        "archive.org"
    )

    fun offlineRootDir(context: Context): File = File(context.applicationContext.filesDir, OFFLINE_DIR_NAME)

    fun cancelOngoingDownload() {
        cancelRequested.set(true)
    }

    internal fun isSafeRelPath(relPath: String): Boolean {
        if (relPath.isEmpty() || relPath.length > 200) return false
        if (relPath.startsWith("/") || relPath.contains("..") || relPath.contains("\\") ||
            relPath.contains("\u0000") || relPath.contains("//")
        ) {
            return false
        }
        if (!SAFE_CONTENT_PATH_REGEX.matches(relPath)) return false
        return relPath.split("/").all { seg ->
            seg.isNotEmpty() && !seg.startsWith(".") && !seg.startsWith("_")
        }
    }

    internal fun normalizeRelPath(raw: String): String {
        var clean = raw.trim().replace('\\', '/').trimStart('/')
        if (clean.startsWith("notes_data/")) {
            clean = clean.removePrefix("notes_data/")
        }
        return clean
    }

    fun offlineFileFor(context: Context, rawRelPath: String): File? {
        val safeRel = normalizeRelPath(rawRelPath)
        if (!isSafeRelPath(safeRel)) return null
        return runCatching {
            val root = offlineRootDir(context)
            val target = File(root, safeRel)
            val rootCanon = root.canonicalPath
            val targetCanon = target.canonicalPath
            if (targetCanon.startsWith(rootCanon + File.separator)) target else null
        }.getOrNull()
    }

    /**
     * Resolves a saved content JSON file from permanent offline class storage first,
     * falling back to temporary 7-day disk cache if present.
     */
    fun resolveSavedContentFile(context: Context, rawRelPath: String): File? {
        val safeRel = normalizeRelPath(rawRelPath)
        if (!isSafeRelPath(safeRel)) return null
        val offlineFile = offlineFileFor(context, safeRel)
        if (offlineFile != null && offlineFile.isFile && offlineFile.length() > 2L) {
            return offlineFile
        }
        val cacheTarget = runCatching {
            val cacheRoot = File(context.applicationContext.cacheDir, CONTENT_CACHE_DIR)
            val target = File(cacheRoot, safeRel)
            if (target.canonicalPath.startsWith(cacheRoot.canonicalPath + File.separator) &&
                target.isFile && target.length() > 2L
            ) target else null
        }.getOrNull()
        return cacheTarget
    }

    /**
     * Matches canonical subject IDs from `subjects_index.json` for a given class + board.
     * Mirrors `apps/php/src/Support/Catalog.php`.
     */
    internal fun matchesClassAndBoard(subjectId: String, classLevel: String, board: String): Boolean {
        val id = subjectId.trim().lowercase(Locale.US)
        val cls = classLevel.trim().removeSuffix("th")
        val isBseb = board.equals("BSEB", ignoreCase = true)
        val isCbse = board.equals("CBSE", ignoreCase = true)
        return when (cls) {
            "6", "7", "8", "9", "10" -> id.endsWith(cls)
            "11" -> {
                if (isBseb) {
                    id.endsWith("bseb11") || id in setOf("history11", "politicalscience11", "economics11")
                } else {
                    id.endsWith("cb11") || id in setOf("history11", "politicalscience11", "economics11")
                }
            }
            else -> { // Class 12
                if (isCbse) {
                    id.endsWith("cb12") || id in setOf("history12", "politicalscience12", "economics12")
                } else {
                    id in setOf(
                        "biology", "physics", "chemistry", "mathematics",
                        "hindi", "english", "urdu",
                        "history12", "politicalscience12", "economics12"
                    )
                }
            }
        }
    }

    fun resolveSelectedClassScope(context: Context): ClassOfflineScope {
        val cls = AppPreferences.getClassLevel(context)
        val board = AppPreferences.getStudentBoard(context)
        val goal = AppPreferences.getGoalCategory(context)
        val trackId = AppPreferences.getTargetTrackId(context)
        val enabledIds = AppPreferences.getEnabledSubjects(context)
        val allSubjects = runCatching { NotesRepository(context).getSubjectSummaries() }.getOrDefault(emptyList())

        val classSubjects = allSubjects.filter { matchesClassAndBoard(it.id, cls, board) }
            .ifEmpty { allSubjects.filter { it.id in enabledIds } }
        val activeInClass = classSubjects.filter { it.id in enabledIds }
            .ifEmpty { classSubjects }

        val labelEn = "Class $cls · $board"
        val labelHi = "कक्षा $cls · $board"
        return ClassOfflineScope(
            classLevel = cls,
            board = board,
            goalCategory = goal,
            trackId = trackId,
            displayLabelEn = labelEn,
            displayLabelHi = labelHi,
            activeSubjects = activeInClass,
            allClassSubjects = classSubjects
        )
    }

    fun buildDownloadPlan(
        context: Context,
        includeAllClassSubjects: Boolean = false,
        includeEbooks: Boolean = false
    ): OfflineDownloadPlan {
        val scope = resolveSelectedClassScope(context)
        val targetSubjects = if (includeAllClassSubjects) scope.allClassSubjects else scope.activeSubjects
        val seen = LinkedHashSet<String>()
        val paths = ArrayList<String>()

        fun pushPath(raw: String) {
            val norm = normalizeRelPath(raw)
            if (isSafeRelPath(norm) && seen.add(norm)) {
                paths.add(norm)
            }
        }

        // Core indexes & supporting feeds
        pushPath("subjects_index.json")
        pushPath("topic_taxonomy.json")
        pushPath("model_papers/index.json")
        pushPath("official_ebooks.json")
        pushPath("exam_calendar.json")
        pushPath("syllabus_scope.json")
        pushPath("bseb_2027_notices.json")
        pushPath("jee_official_feed.json")
        pushPath("neet_official_feed.json")

        if (scope.goalCategory == "entrance" || scope.goalCategory == "competitive") {
            pushPath("competitive_pyq_sets.json")
            pushPath("jnvst_pyq_sets.json")
            pushPath("under10_pyq_sets.json")
            pushPath("exam_track_packs.json")
        }

        val modelPaperSubjects = readModelPaperSubjectIds(context)
        for (sub in targetSubjects) {
            for (ch in sub.chapterSummaries) {
                val rel = ch.filePath.takeIf { isSafeRelPath(normalizeRelPath(it)) }
                    ?: "${sub.id}/ch${ch.id.toString().padStart(2, '0')}.json"
                pushPath(rel)
            }
            pushPath("practice_bank/${sub.id}.json")
            if (sub.id in modelPaperSubjects) {
                pushPath("model_papers/${sub.id}.json")
            }
        }

        // Add NEET/JEE banks when competitive senior track is active
        val isSeniorComp = scope.goalCategory == "competitive" ||
            scope.trackId in setOf("neet_ug", "jee_main_adv", "iiser_iat", "olympiad_pcmb")
        if (isSeniorComp) {
            val activeBases = targetSubjects.map { AppPreferences.baseSubjectIdOf(it.id) }.toSet()
            val neetJeeCandidates = buildList {
                if ("physics" in activeBases) {
                    add("neet_jee_bank/neet-physics11.json")
                    add("neet_jee_bank/neet-physics12.json")
                    add("neet_jee_bank/jee-physics11.json")
                    add("neet_jee_bank/jee-physics12.json")
                }
                if ("chemistry" in activeBases) {
                    add("neet_jee_bank/neet-chemistry11.json")
                    add("neet_jee_bank/neet-chemistry12.json")
                    add("neet_jee_bank/jee-chemistry11.json")
                    add("neet_jee_bank/jee-chemistry12.json")
                }
                if ("biology" in activeBases) {
                    add("neet_jee_bank/neet-biology11.json")
                    add("neet_jee_bank/neet-biology12.json")
                }
                if ("mathematics" in activeBases) {
                    add("neet_jee_bank/jee-mathematics11.json")
                    add("neet_jee_bank/jee-mathematics12.json")
                }
            }
            neetJeeCandidates.forEach(::pushPath)
        }

        val ebookTargets = if (includeEbooks) {
            collectEbookTargets(context, targetSubjects)
        } else {
            emptyList()
        }

        val savedJsonCount = paths.count { rel ->
            val f = offlineFileFor(context, rel)
            f != null && f.isFile && f.length() > 2L
        }
        val savedEbookCount = ebookTargets.count { target ->
            isEbookFileSaved(context, target.ebookId)
        }

        return OfflineDownloadPlan(
            scope = scope,
            includeAllClassSubjects = includeAllClassSubjects,
            includeEbooks = includeEbooks,
            jsonPaths = paths,
            ebookTargets = ebookTargets,
            alreadySavedJsonCount = savedJsonCount,
            alreadySavedEbookCount = savedEbookCount
        )
    }

    private fun readModelPaperSubjectIds(context: Context): Set<String> {
        return runCatching {
            val raw = NotesRepository(context).getModelPapersRawJson(null)
            val arr = JSONArray(raw)
            val set = HashSet<String>()
            for (i in 0 until arr.length()) {
                val sid = arr.optJSONObject(i)?.optString("subjectId").orEmpty().trim()
                if (sid.isNotEmpty()) set.add(sid)
            }
            set
        }.getOrDefault(emptySet())
    }

    private fun collectEbookTargets(context: Context, subjects: List<SubjectSummaryModel>): List<OfflineEbookTarget> {
        val raw = runCatching {
            val off = offlineFileFor(context, "official_ebooks.json")
            if (off != null && off.isFile && off.length() > 20L) off.readText(Charsets.UTF_8)
            else context.assets.open("notes_data/official_ebooks.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
        }.getOrNull() ?: return emptyList()

        val root = runCatching { JSONObject(raw) }.getOrNull() ?: return emptyList()
        val subjectsObj = root.optJSONObject("subjects") ?: return emptyList()
        val medium = AppPreferences.getStudyMedium(context)
        val targets = ArrayList<OfflineEbookTarget>()

        val seenKeys = HashSet<String>()
        for (sub in subjects) {
            val baseId = AppPreferences.baseSubjectIdOf(sub.id)
            val lookupId = if (subjectsObj.has(sub.id)) sub.id else if (subjectsObj.has(baseId)) baseId else continue
            if (!seenKeys.add(lookupId)) continue
            val sObj = subjectsObj.optJSONObject(lookupId) ?: continue
            val chapters = sObj.optJSONArray("chapters") ?: continue
            val useEn = (baseId == "english") || (medium == StudyMedium.ENGLISH && baseId != "hindi" && baseId != "urdu")
            val effMed = when {
                baseId == "hindi" || baseId == "urdu" -> "hi"
                baseId == "english" -> "en"
                medium == StudyMedium.ENGLISH -> "en"
                else -> "hi"
            }
            for (idx in 0 until chapters.length()) {
                val ch = chapters.optJSONObject(idx) ?: continue
                val chNum = ch.optInt("ch", idx + 1)
                val url = if (useEn) ch.optString("urlEn").ifBlank { ch.optString("urlHi") }
                else ch.optString("urlHi").ifBlank { ch.optString("urlEn") }
                if (url.isBlank() || !isOfficialEbookUrlAllowed(url)) continue
                val title = if (useEn) ch.optString("titleEn").ifBlank { ch.optString("titleHi") }
                else ch.optString("titleHi").ifBlank { ch.optString("titleEn") }
                val ebookId = "ncert_${lookupId}_ch${chNum}_$effMed"
                targets.add(OfflineEbookTarget(ebookId = ebookId, title = "Ch $chNum. $title", url = url))
            }
        }
        return targets
    }

    suspend fun downloadPlan(
        context: Context,
        plan: OfflineDownloadPlan,
        forceRefresh: Boolean = false,
        onProgress: (OfflineDownloadProgress) -> Unit
    ): Result<OfflineSyncSummary> = withContext(Dispatchers.IO) {
        cancelRequested.set(false)
        val appCtx = context.applicationContext
        val total = plan.totalFilesCount.coerceAtLeast(1)
        val completed = AtomicInteger(0)
        val failed = AtomicInteger(0)
        val downloadedBytes = AtomicLong(0L)
        val semaphore = Semaphore(4)

        try {
            coroutineScope {
                val jsonJobs = plan.jsonPaths.map { relPath ->
                    async {
                        if (cancelRequested.get()) return@async
                        semaphore.withPermit {
                            if (cancelRequested.get()) return@withPermit
                            val target = offlineFileFor(appCtx, relPath)
                            if (target != null) {
                                if (!forceRefresh && target.isFile && target.length() > 2L) {
                                    downloadedBytes.addAndGet(target.length())
                                } else {
                                    val fetched = fetchRemoteJsonValidated(relPath)
                                    if (fetched != null) {
                                        writeFileAtomic(target, fetched)
                                        downloadedBytes.addAndGet(target.length())
                                    } else {
                                        // Try bundled asset fallback for core files if offline/404
                                        val assetFallback = readAssetFallbackIfExists(appCtx, relPath)
                                        if (assetFallback != null) {
                                            writeFileAtomic(target, assetFallback)
                                            downloadedBytes.addAndGet(target.length())
                                        } else {
                                            failed.incrementAndGet()
                                        }
                                    }
                                }
                            }
                            val done = completed.incrementAndGet()
                            onProgress(
                                OfflineDownloadProgress(
                                    completed = done,
                                    total = total,
                                    downloadedBytes = downloadedBytes.get(),
                                    currentLabel = relPath,
                                    failedCount = failed.get()
                                )
                            )
                        }
                    }
                }
                jsonJobs.awaitAll()

                if (!cancelRequested.get() && plan.ebookTargets.isNotEmpty()) {
                    val pdfSem = Semaphore(2)
                    val pdfJobs = plan.ebookTargets.map { ebook ->
                        async {
                            if (cancelRequested.get()) return@async
                            pdfSem.withPermit {
                                if (cancelRequested.get()) return@withPermit
                                val target = resolvePrivateEbookFile(appCtx, ebook.ebookId)
                                if (!forceRefresh && isValidPdfFile(target)) {
                                    downloadedBytes.addAndGet(target.length())
                                } else {
                                    val ok = downloadVerifiedPdf(ebook.url, target)
                                    if (ok) {
                                        downloadedBytes.addAndGet(target.length())
                                    } else {
                                        failed.incrementAndGet()
                                    }
                                }
                                val done = completed.incrementAndGet()
                                onProgress(
                                    OfflineDownloadProgress(
                                        completed = done,
                                        total = total,
                                        downloadedBytes = downloadedBytes.get(),
                                        currentLabel = ebook.title,
                                        failedCount = failed.get()
                                    )
                                )
                            }
                        }
                    }
                    pdfJobs.awaitAll()
                }
            }

            if (cancelRequested.get()) {
                return@withContext Result.failure(IllegalStateException("Download cancelled."))
            }

            val savedNow = plan.jsonPaths.count { rel ->
                val f = offlineFileFor(appCtx, rel)
                f != null && f.isFile && f.length() > 2L
            }
            val nowMs = System.currentTimeMillis()
            val meta = JSONObject().apply {
                put("classLevel", plan.scope.classLevel)
                put("board", plan.scope.board)
                put("classLabel", plan.scope.displayLabelEn)
                put("lastSyncedMs", nowMs)
                put("savedJsonCount", savedNow)
                put("totalJsonCount", plan.jsonPaths.size)
                put("savedBytes", directorySize(offlineRootDir(appCtx)))
            }
            AppPreferences.setOfflineClassSyncMetaJson(appCtx, meta.toString())
            NotesRepository(appCtx).clearCache()

            val summary = OfflineSyncSummary(
                classLabel = plan.scope.displayLabelEn,
                lastSyncedMs = nowMs,
                savedJsonCount = savedNow,
                totalJsonCount = plan.jsonPaths.size,
                savedBytes = directorySize(offlineRootDir(appCtx))
            )
            Result.success(summary)
        } catch (ex: Exception) {
            Result.failure(ex)
        }
    }

    fun getLastSyncSummary(context: Context): OfflineSyncSummary {
        val scope = resolveSelectedClassScope(context)
        val raw = AppPreferences.getOfflineClassSyncMetaJson(context)
        val obj = runCatching { JSONObject(raw) }.getOrNull()
        val offDir = offlineRootDir(context)
        val actualBytes = directorySize(offDir)
        val actualFiles = countFiles(offDir)
        return OfflineSyncSummary(
            classLabel = obj?.optString("classLabel").orEmpty().ifBlank { scope.displayLabelEn },
            lastSyncedMs = obj?.optLong("lastSyncedMs", 0L) ?: 0L,
            savedJsonCount = actualFiles,
            totalJsonCount = obj?.optInt("totalJsonCount", 0) ?: 0,
            savedBytes = actualBytes
        )
    }

    suspend fun computeStorageBreakdown(context: Context): AppStorageBreakdown = withContext(Dispatchers.IO) {
        val appCtx = context.applicationContext
        val offDir = offlineRootDir(appCtx)
        val ebooksDir = File(appCtx.filesDir, EBOOKS_DIR_NAME)
        val aiDir = File(appCtx.filesDir, AI_MODELS_DIR_NAME)
        val photosDir = File(appCtx.filesDir, CUSTOM_PHOTOS_DIR_NAME)

        AppStorageBreakdown(
            offlineClassFilesCount = countFiles(offDir),
            offlineClassBytes = directorySize(offDir),
            ebookPdfCount = countFiles(ebooksDir),
            ebookPdfBytes = directorySize(ebooksDir),
            aiModelBytes = directorySize(aiDir),
            tempCacheBytes = directorySize(appCtx.cacheDir),
            customPhotosBytes = directorySize(photosDir)
        )
    }

    suspend fun clearOfflineClassContent(context: Context): Long = withContext(Dispatchers.IO) {
        val dir = offlineRootDir(context)
        val bytes = directorySize(dir)
        runCatching { dir.deleteRecursively() }
        AppPreferences.setOfflineClassSyncMetaJson(context, "{}")
        NotesRepository(context).clearCache()
        bytes
    }

    suspend fun clearOfflineEbookPdfs(context: Context): Long = withContext(Dispatchers.IO) {
        val dir = File(context.applicationContext.filesDir, EBOOKS_DIR_NAME)
        val bytes = directorySize(dir)
        runCatching { dir.deleteRecursively() }
        bytes
    }

    suspend fun clearTemporaryCacheOnly(context: Context): Long = withContext(Dispatchers.IO) {
        val appCtx = context.applicationContext
        val bytes = directorySize(appCtx.cacheDir)
        appCtx.cacheDir.listFiles()?.forEach { child ->
            runCatching { child.deleteRecursively() }
        }
        bytes
    }

    fun formatBytes(bytes: Long): String {
        if (bytes < 1024L) return "$bytes B"
        val kb = bytes / 1024.0
        if (kb < 1024.0) return String.format(Locale.US, "%.1f KB", kb)
        val mb = kb / 1024.0
        if (mb < 1024.0) return String.format(Locale.US, "%.1f MB", mb)
        return String.format(Locale.US, "%.2f GB", mb / 1024.0)
    }

    private fun directorySize(file: File): Long {
        if (!file.exists() || !file.canRead()) return 0L
        if (file.isFile) return file.length()
        return file.listFiles()?.sumOf(::directorySize) ?: 0L
    }

    private fun countFiles(file: File): Int {
        if (!file.exists() || !file.canRead()) return 0
        if (file.isFile) return 1
        return file.listFiles()?.sumOf(::countFiles) ?: 0
    }

    private fun fetchRemoteJsonValidated(safeRelPath: String): String? {
        val urlStr = "${AdminPanelManager.PHP_BASE_URL}/api/content/$safeRelPath"
        if (!urlStr.startsWith("https://", ignoreCase = true)) return null
        val conn = runCatching { URL(urlStr).openConnection() as? HttpURLConnection }.getOrNull() ?: return null
        return try {
            conn.requestMethod = "GET"
            conn.instanceFollowRedirects = false
            conn.connectTimeout = CONNECT_TIMEOUT_MS
            conn.readTimeout = READ_TIMEOUT_MS
            conn.setRequestProperty("Accept", "application/json")
            if (conn.responseCode !in 200..299) return null
            if (conn.contentLengthLong > MAX_JSON_BYTES) return null
            val out = ByteArrayOutputStream()
            conn.inputStream.use { inp ->
                val buf = ByteArray(8192)
                var total = 0L
                while (true) {
                    val r = inp.read(buf)
                    if (r <= 0) break
                    total += r
                    if (total > MAX_JSON_BYTES) return null
                    out.write(buf, 0, r)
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

    private fun readAssetFallbackIfExists(context: Context, safeRelPath: String): String? {
        return runCatching {
            context.assets.open("notes_data/$safeRelPath").bufferedReader(Charsets.UTF_8).use { reader ->
                val text = reader.readText()
                if (isValidJsonPayload(text)) text else null
            }
        }.getOrNull()
    }

    private fun isValidJsonPayload(raw: String): Boolean {
        val trimmed = raw.trimStart()
        if (trimmed.isEmpty()) return false
        return runCatching {
            when (trimmed[0]) {
                '{' -> JSONObject(trimmed)
                '[' -> JSONArray(trimmed)
                else -> return false
            }
            true
        }.getOrDefault(false)
    }

    private fun writeFileAtomic(target: File, text: String) {
        val parent = target.parentFile ?: return
        val tmp = File(parent, "${target.name}.tmp.${System.nanoTime()}")
        try {
            if (!parent.exists() && !parent.mkdirs()) return
            tmp.writeText(text, Charsets.UTF_8)
            if (!tmp.renameTo(target)) {
                if (target.exists()) target.delete()
                if (!tmp.renameTo(target)) tmp.delete()
            }
        } catch (_: Exception) {
            tmp.delete()
        }
    }

    private fun sanitizeSlug(raw: String): String {
        val clean = raw.trim()
            .replace("\u0000", "")
            .replace(Regex("[/\\\\]+"), "_")
            .replace(Regex("[^A-Za-z0-9._-]"), "_")
            .replace(Regex("\\.{2,}"), "_")
            .trimStart('.')
            .take(92)
        return clean.ifBlank { "ebook" }
    }

    private fun resolvePrivateEbookFile(context: Context, ebookId: String): File {
        val dir = File(context.filesDir, EBOOKS_DIR_NAME).apply { mkdirs() }
        val canonicalDir = dir.canonicalFile
        val target = File(canonicalDir, "${sanitizeSlug(ebookId)}.pdf").canonicalFile
        require(target.parentFile == canonicalDir) { "Invalid ebook path" }
        return target
    }

    private fun isEbookFileSaved(context: Context, ebookId: String): Boolean {
        return runCatching { isValidPdfFile(resolvePrivateEbookFile(context, ebookId)) }.getOrDefault(false)
    }

    private fun isValidPdfFile(file: File): Boolean {
        if (!file.isFile || file.length() <= 1024L) return false
        return runCatching {
            file.inputStream().use { inp ->
                val head = ByteArray(16)
                val n = inp.read(head)
                n >= 5 && String(head, 0, n, Charsets.US_ASCII).trimStart().startsWith("%PDF-")
            }
        }.getOrDefault(false)
    }

    private fun isOfficialEbookUrlAllowed(rawUrl: String): Boolean {
        return runCatching {
            val parsed = URL(rawUrl)
            val host = parsed.host.lowercase(Locale.US)
            parsed.protocol.equals("https", ignoreCase = true) &&
                ALLOWED_EBOOK_HOSTS.any { h -> host == h || host.endsWith(".$h") }
        }.getOrDefault(false)
    }

    private fun downloadVerifiedPdf(rawUrl: String, targetFile: File): Boolean {
        if (!isOfficialEbookUrlAllowed(rawUrl)) return false
        var currentUrl = rawUrl
        var redirects = 0
        var conn: HttpURLConnection? = null
        val tmpFile = File(targetFile.parentFile, "${targetFile.name}.tmp.${System.nanoTime()}")
        return try {
            while (redirects < 6) {
                if (!isOfficialEbookUrlAllowed(currentUrl)) return false
                val parsed = URL(currentUrl)
                conn = (parsed.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 20_000
                    readTimeout = 45_000
                    instanceFollowRedirects = false
                    setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AbhyasOS/2.0")
                    setRequestProperty("Accept", "application/pdf,application/octet-stream;q=0.9,*/*;q=0.8")
                }
                val code = conn.responseCode
                if (code in 301..308) {
                    val location = conn.getHeaderField("Location").orEmpty()
                    conn.disconnect()
                    conn = null
                    if (location.isBlank()) return false
                    currentUrl = URL(parsed, location).toString()
                    redirects++
                } else {
                    break
                }
            }
            val activeConn = conn ?: return false
            if (activeConn.responseCode !in 200..299) return false
            if (!isOfficialEbookUrlAllowed(activeConn.url.toString())) return false
            val ctype = activeConn.contentType.orEmpty().lowercase(Locale.US)
            if (ctype.contains("text/html")) return false

            targetFile.parentFile?.mkdirs()
            BufferedInputStream(activeConn.inputStream).use { input ->
                FileOutputStream(tmpFile).use { output ->
                    val buf = ByteArray(16 * 1024)
                    var read: Int
                    var total = 0L
                    var checked = false
                    while (input.read(buf).also { read = it } != -1) {
                        if (!checked && read > 0) {
                            checked = true
                            val head = String(buf, 0, minOf(read, 32), Charsets.US_ASCII).trimStart()
                            if (!head.startsWith("%PDF-")) return false
                        }
                        total += read
                        if (total > MAX_PDF_BYTES) return false
                        output.write(buf, 0, read)
                    }
                    if (total <= 1024L) return false
                    output.flush()
                }
            }
            if (targetFile.exists()) targetFile.delete()
            if (!tmpFile.renameTo(targetFile)) {
                tmpFile.copyTo(targetFile, overwrite = true)
                tmpFile.delete()
            }
            isValidPdfFile(targetFile)
        } catch (_: Exception) {
            false
        } finally {
            conn?.disconnect()
            if (tmpFile.exists()) tmpFile.delete()
        }
    }
}
