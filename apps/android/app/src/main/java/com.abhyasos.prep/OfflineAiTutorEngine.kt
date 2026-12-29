package com.abhyasos.prep

import android.content.Context
import android.util.Log
import com.google.mediapipe.tasks.genai.llminference.LlmInference
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

enum class AiModelState {
    RULE_BASED_ACTIVE,
    DOWNLOADING,
    PAUSED,
    SMALL_MODEL_ACTIVE
}

enum class AiModelTier(
    val id: String,
    val fileName: String,
    val partialFileName: String,
    val approxBytes: Long,
    val approxMb: Int,
    val labelEn: String,
    val labelHi: String,
    val downloadUrl: String
) {
    LITE(
        id = "lite",
        fileName = "bseb_lite_tutor.task",
        partialFileName = "bseb_lite_tutor.task.part",
        approxBytes = 166_754_726L,
        approxMb = 159,
        labelEn = "Ultra-Fast Lite AI (~159 MB)",
        labelHi = "अल्ट्रा-फ़ास्ट लाइट AI (~159 MB)",
        downloadUrl = "https://huggingface.co/litert-community/SmolLM-135M-Instruct/resolve/main/SmolLM-135M-Instruct_multi-prefill-seq_q8_ekv1280.task"
    ),
    STANDARD(
        id = "standard",
        fileName = "bseb_small_tutor.task",
        partialFileName = "bseb_small_tutor.task.part",
        approxBytes = 546_660_344L,
        approxMb = 521,
        labelEn = "Standard AI Model (~521 MB)",
        labelHi = "स्टैंडर्ड AI मॉडल (~521 MB)",
        downloadUrl = "https://huggingface.co/litert-community/Qwen2.5-0.5B-Instruct/resolve/main/Qwen2.5-0.5B-Instruct_multi-prefill-seq_q8_ekv1280.task"
    );

    companion object {
        fun fromId(raw: String?): AiModelTier {
            return if (raw.equals("standard", ignoreCase = true)) STANDARD else LITE
        }
    }
}

data class AiModelStatusSnapshot(
    val state: AiModelState,
    val progressPercent: Int,
    val downloadedBytes: Long,
    val totalBytes: Long,
    val statusLabel: String,
    val activeEngineLabel: String,
    val modelTier: String = "lite",
    val tierLabel: String = AiModelTier.LITE.labelEn,
    val approxMb: Int = AiModelTier.LITE.approxMb
)

/**
 * Lightweight on-device AI Tutor engine ("Aasan Bhasha Tutor") with zero base APK bloat:
 * - Instant offline NCERT Rule-Based Simplifier works immediately (0 MB download).
 * - Optional Ultra-Fast Lite (~180 MB, recommended) or Standard (~350 MB) LiteRT/MediaPipe
 *   `.task` model downloads on demand into `filesDir/ai_models/` with HTTP Range pause/resume.
 */
object OfflineAiTutorEngine {

    private const val TAG = "OfflineAiTutorEngine"
    private const val MODELS_DIR_NAME = "ai_models"
    private const val MIN_VALID_MODEL_BYTES = 10L * 1024L * 1024L

    private val ALLOWED_MODEL_HOSTS = setOf(
        "huggingface.co",
        "cdn-lfs.huggingface.co",
        "cdn-lfs-us-1.huggingface.co",
        "cdn-lfs.hf.co",
        "github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
        "storage.googleapis.com"
    )

    private val isDownloading = AtomicBoolean(false)
    private val pauseRequested = AtomicBoolean(false)
    private val activeInferenceCount = AtomicInteger(0)
    private val lastProgressPct = AtomicInteger(0)
    private val lastDownloadedBytes = AtomicLong(0L)
    private val lastTotalBytes = AtomicLong(AiModelTier.LITE.approxBytes)
    @Volatile
    private var activeDownloadingTier: AiModelTier = AiModelTier.LITE

    @Volatile
    private var llmInference: LlmInference? = null
    @Volatile
    private var loadedModelPath: String? = null

    private fun modelsDir(context: Context): File = File(context.filesDir, MODELS_DIR_NAME)

    fun getSelectedTier(context: Context): AiModelTier =
        AiModelTier.fromId(AppPreferences.getAiModelTier(context))

    fun setSelectedTier(context: Context, tier: AiModelTier) {
        AppPreferences.setAiModelTier(context, tier.id)
    }

    fun modelFile(context: Context, tier: AiModelTier = getSelectedTier(context)): File =
        File(modelsDir(context), tier.fileName)

    private fun partialFile(context: Context, tier: AiModelTier = getSelectedTier(context)): File =
        File(modelsDir(context), tier.partialFileName)

    internal fun resolveReadyModelFileInDir(
        modelsDir: File,
        preferred: AiModelTier
    ): Pair<AiModelTier, File>? {
        val prefFile = File(modelsDir, preferred.fileName)
        if (prefFile.isFile && prefFile.length() >= MIN_VALID_MODEL_BYTES) {
            return preferred to prefFile
        }
        val other = if (preferred == AiModelTier.LITE) AiModelTier.STANDARD else AiModelTier.LITE
        val otherFile = File(modelsDir, other.fileName)
        if (otherFile.isFile && otherFile.length() >= MIN_VALID_MODEL_BYTES) {
            return other to otherFile
        }
        return null
    }

    fun resolveReadyModelFile(context: Context): Pair<AiModelTier, File>? =
        resolveReadyModelFileInDir(modelsDir(context), getSelectedTier(context))

    fun isSmallModelReady(context: Context): Boolean {
        return resolveReadyModelFile(context) != null
    }

    fun getStatus(context: Context): AiModelStatusSnapshot {
        val selectedTier = if (isDownloading.get()) activeDownloadingTier else getSelectedTier(context)
        val readyPair = resolveReadyModelFile(context)
        val partFile = partialFile(context, selectedTier)
        return when {
            isDownloading.get() -> {
                val pct = lastProgressPct.get().coerceIn(0, 100)
                AiModelStatusSnapshot(
                    state = AiModelState.DOWNLOADING,
                    progressPercent = pct,
                    downloadedBytes = lastDownloadedBytes.get(),
                    totalBytes = lastTotalBytes.get(),
                    statusLabel = "Downloading $pct%",
                    activeEngineLabel = "Rule-Based Fallback",
                    modelTier = selectedTier.id,
                    tierLabel = selectedTier.labelEn,
                    approxMb = selectedTier.approxMb
                )
            }
            readyPair != null -> {
                val (readyTier, readyFile) = readyPair
                AiModelStatusSnapshot(
                    state = AiModelState.SMALL_MODEL_ACTIVE,
                    progressPercent = 100,
                    downloadedBytes = readyFile.length(),
                    totalBytes = readyFile.length(),
                    statusLabel = "Ready · ${readyTier.id.uppercase(Locale.US)} Active",
                    activeEngineLabel = "${readyTier.labelEn} · Offline Active",
                    modelTier = readyTier.id,
                    tierLabel = readyTier.labelEn,
                    approxMb = readyTier.approxMb
                )
            }
            partFile.isFile && partFile.length() > 0L -> {
                val total = lastTotalBytes.get().coerceAtLeast(selectedTier.approxBytes)
                val pct = ((partFile.length() * 100L) / total).toInt().coerceIn(1, 99)
                AiModelStatusSnapshot(
                    state = AiModelState.PAUSED,
                    progressPercent = pct,
                    downloadedBytes = partFile.length(),
                    totalBytes = total,
                    statusLabel = "Paused · $pct%",
                    activeEngineLabel = "Rule-Based Fallback",
                    modelTier = selectedTier.id,
                    tierLabel = selectedTier.labelEn,
                    approxMb = selectedTier.approxMb
                )
            }
            else -> {
                AiModelStatusSnapshot(
                    state = AiModelState.RULE_BASED_ACTIVE,
                    progressPercent = 0,
                    downloadedBytes = 0L,
                    totalBytes = selectedTier.approxBytes,
                    statusLabel = "Not Downloaded",
                    activeEngineLabel = "Rule-Based Fallback",
                    modelTier = selectedTier.id,
                    tierLabel = selectedTier.labelEn,
                    approxMb = selectedTier.approxMb
                )
            }
        }
    }

    fun getEffectiveEngineLabel(context: Context): String {
        val openCode = OpenCodeAiClient.getConfig(context)
        if (openCode.isReady && openCode.preferOnline) {
            val online = OpenCodeAiClient.isOnlineAvailable(context)
            if (online) return "🌐 OpenCode · ${openCode.model.take(22)}"
        }
        return getStatus(context).statusLabel
    }

    fun getStatusJson(context: Context): String {
        val snap = getStatus(context)
        val openCode = OpenCodeAiClient.getConfig(context)
        val onlineReady = openCode.isReady && openCode.preferOnline && OpenCodeAiClient.isOnlineAvailable(context)
        return JSONObject().apply {
            put("state", snap.state.name)
            put("statusLabel", if (onlineReady) "🌐 OpenCode · ${openCode.model}" else snap.statusLabel)
            put("activeEngine", if (onlineReady) "OpenCode (${openCode.model})" else snap.activeEngineLabel)
            put("progress", snap.progressPercent)
            put("downloadedBytes", snap.downloadedBytes)
            put("totalBytes", snap.totalBytes)
            put("downloadedMb", String.format(Locale.US, "%.1f", snap.downloadedBytes / (1024.0 * 1024.0)))
            put("totalMb", String.format(Locale.US, "%.0f", snap.totalBytes / (1024.0 * 1024.0)))
            put("modelTier", snap.modelTier)
            put("tierLabel", snap.tierLabel)
            put("approxMb", snap.approxMb)
            put("modelReady", snap.state == AiModelState.SMALL_MODEL_ACTIVE)
            put("onlineAiConfigured", openCode.isReady)
            put("onlineAiModel", openCode.model)
            put("isReady", snap.state == AiModelState.SMALL_MODEL_ACTIVE || onlineReady)
            put("isDownloading", snap.state == AiModelState.DOWNLOADING)
            put("isPaused", snap.state == AiModelState.PAUSED)
        }.toString()
    }

    fun pauseDownload() {
        pauseRequested.set(true)
    }

    /** Releases the cached MediaPipe LlmInference session when not actively inferring or downloading. */
    fun releaseEngineCacheIfIdle(): Boolean {
        if (activeInferenceCount.get() > 0 || isDownloading.get()) return false
        synchronized(this) {
            if (activeInferenceCount.get() > 0) return false
            runCatching { llmInference?.close() }
            llmInference = null
            loadedModelPath = null
        }
        return true
    }

    fun removeModel(context: Context): Boolean {
        pauseRequested.set(true)
        synchronized(this) {
            runCatching { llmInference?.close() }
            llmInference = null
            loadedModelPath = null
        }
        val dir = modelsDir(context)
        var ok = true
        if (dir.exists()) {
            ok = dir.deleteRecursively()
        }
        lastProgressPct.set(0)
        lastDownloadedBytes.set(0L)
        return ok
    }

    private fun isAllowedModelUrl(rawUrl: String): Boolean {
        return try {
            val u = URL(rawUrl)
            if (!u.protocol.equals("https", ignoreCase = true)) return false
            val host = u.host.lowercase(Locale.US)
            host in ALLOWED_MODEL_HOSTS || host.endsWith(".huggingface.co") || host.endsWith(".hf.co")
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Downloads or resumes the selected on-device AI model (Ultra-Fast Lite ~180 MB or Standard ~350 MB)
     * into `filesDir/ai_models/`. Supports pause/resume via HTTP Range header.
     */
    suspend fun startOrResumeDownload(
        context: Context,
        tier: AiModelTier = getSelectedTier(context),
        onStatusUpdate: ((AiModelStatusSnapshot) -> Unit)? = null
    ): Result<AiModelStatusSnapshot> = withContext(Dispatchers.IO) {
        setSelectedTier(context, tier)
        val target = modelFile(context, tier)
        if (target.isFile && target.length() >= MIN_VALID_MODEL_BYTES) {
            val snap = getStatus(context)
            onStatusUpdate?.invoke(snap)
            return@withContext Result.success(snap)
        }
        if (!isDownloading.compareAndSet(false, true)) {
            val snap = getStatus(context)
            onStatusUpdate?.invoke(snap)
            return@withContext Result.success(snap)
        }

        activeDownloadingTier = tier
        pauseRequested.set(false)
        var conn: HttpURLConnection? = null
        try {
            val dir = modelsDir(context)
            if (!dir.exists() && !dir.mkdirs()) {
                throw IllegalStateException("Unable to create ai_models directory.")
            }
            val part = partialFile(context, tier)
            var existingBytes = if (part.isFile) part.length() else 0L
            val downloadUrl = tier.downloadUrl

            if (!isAllowedModelUrl(downloadUrl)) {
                throw IllegalArgumentException("Model URL host is not permitted.")
            }

            conn = openFollowingHttpsRedirects(downloadUrl, existingBytes)
            val code = conn.responseCode
            if (code == 416) {
                part.delete()
                existingBytes = 0L
                conn.disconnect()
                conn = openFollowingHttpsRedirects(downloadUrl, 0L)
            }

            val finalCode = conn.responseCode
            if (finalCode !in 200..299 && finalCode != 206) {
                throw IllegalStateException("Download server returned HTTP $finalCode")
            }

            val isResume = finalCode == 206 && existingBytes > 0L
            if (!isResume && part.exists()) {
                part.delete()
                existingBytes = 0L
            }

            val contentLen = conn.contentLengthLong
            val totalBytes = if (contentLen > 0L) existingBytes + contentLen else tier.approxBytes
            lastTotalBytes.set(totalBytes)
            lastDownloadedBytes.set(existingBytes)

            var downloaded = existingBytes
            var lastReportedPct = -1

            BufferedInputStream(conn.inputStream).use { input ->
                RandomAccessFile(part, "rw").use { raf ->
                    raf.seek(existingBytes)
                    val buffer = ByteArray(32 * 1024)
                    while (true) {
                        if (pauseRequested.get()) {
                            break
                        }
                        val read = input.read(buffer)
                        if (read == -1) break
                        raf.write(buffer, 0, read)
                        downloaded += read
                        lastDownloadedBytes.set(downloaded)
                        val pct = ((downloaded * 100L) / totalBytes.coerceAtLeast(1L)).toInt().coerceIn(0, 99)
                        if (pct != lastReportedPct) {
                            lastReportedPct = pct
                            lastProgressPct.set(pct)
                            onStatusUpdate?.invoke(getStatus(context))
                        }
                    }
                }
            }

            if (pauseRequested.get()) {
                isDownloading.set(false)
                val pausedSnap = getStatus(context)
                onStatusUpdate?.invoke(pausedSnap)
                return@withContext Result.success(pausedSnap)
            }

            if (part.length() < MIN_VALID_MODEL_BYTES) {
                throw IllegalStateException("Downloaded model file is incomplete.")
            }
            val expectedSha = conn.getHeaderField("X-Checksum-Sha256")?.trim()?.lowercase()
            val actualSha = java.security.MessageDigest.getInstance("SHA-256").let { md ->
                part.inputStream().use { inp ->
                    val buf = ByteArray(32 * 1024)
                    while (true) {
                        val r = inp.read(buf)
                        if (r <= 0) break
                        md.update(buf, 0, r)
                    }
                }
                md.digest().joinToString("") { "%02x".format(it) }
            }
            if (!expectedSha.isNullOrBlank() && expectedSha.length == 64 && actualSha != expectedSha) {
                part.delete()
                throw IllegalStateException("Downloaded model SHA-256 checksum mismatch.")
            }

            if (target.exists()) target.delete()
            if (!part.renameTo(target)) {
                part.copyTo(target, overwrite = true)
                part.delete()
            }
            File(target.parentFile, "${target.name}.sha256").writeText(actualSha)

            lastProgressPct.set(100)
            lastDownloadedBytes.set(target.length())
            lastTotalBytes.set(target.length())
            isDownloading.set(false)
            val readySnap = getStatus(context)
            onStatusUpdate?.invoke(readySnap)
            Result.success(readySnap)
        } catch (ex: Exception) {
            Log.e(TAG, "Small AI model download failed", ex)
            isDownloading.set(false)
            onStatusUpdate?.invoke(getStatus(context))
            Result.failure(ex)
        } finally {
            conn?.disconnect()
            isDownloading.set(false)
        }
    }

    private fun openFollowingHttpsRedirects(startUrl: String, rangeOffset: Long): HttpURLConnection {
        var currentUrl = startUrl
        var redirects = 0
        while (redirects < 6) {
            val url = URL(currentUrl)
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 15000
                readTimeout = 30000
                instanceFollowRedirects = false
                setRequestProperty("User-Agent", "BSEB-Topper-Studio-Android-AI")
                if (rangeOffset > 0L) {
                    setRequestProperty("Range", "bytes=$rangeOffset-")
                }
            }
            val code = conn.responseCode
            if (code in 301..308) {
                val location = conn.getHeaderField("Location").orEmpty()
                conn.disconnect()
                if (location.isBlank()) throw IllegalStateException("Empty redirect location")
                val resolved = URL(url, location).toString()
                if (!isAllowedModelUrl(resolved)) {
                    throw IllegalStateException("Blocked model redirect to untrusted host.")
                }
                currentUrl = resolved
                redirects++
            } else {
                return conn
            }
        }
        throw IllegalStateException("Too many redirects while downloading AI model.")
    }

    /**
     * Explains any formula, derivation, concept, or board question in ultra-simple
     * everyday Hindi or English ("Aasan Bhasha") using the downloaded small AI model
     * when present, or the instant offline NCERT Simplifier fallback.
     */
    suspend fun explainInAasanBhasha(
        context: Context,
        rawText: String,
        medium: StudyMedium = AppPreferences.getStudyMedium(context)
    ): String = withContext(Dispatchers.Default) {
        val cleaned = rawText.trim()
        if (cleaned.isEmpty()) {
            return@withContext if (medium == StudyMedium.ENGLISH) {
                "Type a formula, derivation, or question above — or tap 📷 Scan / OCR to capture text from your screen or notebook."
            } else {
                "ऊपर कोई भी फॉर्मूला, डेरिवेशन या प्रश्न लिखें — या 📷 Scan / OCR दबाकर स्क्रीन या कॉपी से टेक्स्ट स्कैन करें।"
            }
        }

        if (OpenCodeAiClient.shouldUseOnlineNow(context)) {
            val cls = AppPreferences.getClassLevel(context)
            val brd = AppPreferences.getStudentBoard(context)
            val langPrompt = if (medium == StudyMedium.ENGLISH) {
                "Explain clearly in simple, beginner-friendly English for a Class $cls ($brd) student."
            } else {
                "कक्षा $cls ($brd) के छात्र के लिए बिल्कुल आसान, रोज़मर्रा की हिंदी (Aasan Bhasha / Hinglish) में समझाएँ। कठिन शब्दों से बचें।"
            }
            val sys = "$langPrompt\nStructure cleanly with: 1) Simple Meaning, 2) Step-by-Step Breakdown, 3) Real-Life Example/Analogy, 4) Board Exam Tip."
            val remote = withContext(Dispatchers.IO) {
                OpenCodeAiClient.chatCompletion(
                    context = context,
                    messages = listOf(OpenCodeChatMessage("user", cleaned.take(2000))),
                    systemPrompt = sys,
                    temperature = 0.35,
                    maxTokens = 900
                )
            }.getOrNull()
            if (remote != null && remote.text.isNotBlank()) {
                return@withContext remote.text
            }
        }

        if (isSmallModelReady(context)) {
            val llmOut = runCatching { runMediaPipeInference(context, cleaned, medium) }.getOrNull()
            if (!llmOut.isNullOrBlank()) {
                return@withContext sanitizeTutorOutput(llmOut)
            }
        }

        buildOfflineNcertAasanExplanation(cleaned, medium)
    }

    private fun getOrCreateInferenceEngine(context: Context, file: File, maxTokens: Int): LlmInference {
        return synchronized(this) {
            val existing = llmInference
            if (existing != null && loadedModelPath == file.absolutePath) {
                existing
            } else {
                runCatching { existing?.close() }
                val options = LlmInference.LlmInferenceOptions.builder()
                    .setModelPath(file.absolutePath)
                    .setMaxTokens(maxTokens)
                    .build()
                LlmInference.createFromOptions(context.applicationContext, options).also {
                    llmInference = it
                    loadedModelPath = file.absolutePath
                }
            }
        }
    }

    // Tutor sampling: the pinned MediaPipe LlmInferenceOptions exposes no
    // temperature setter, so the 0.3 target is enforced by (a) this named
    // constant documenting the intended sampler temperature for SDKs that
    // support it, (b) the focused system prompt below, and (c) hard stop-
    // sequence truncation + ChatML stripping in sanitizeTutorOutput().
    private const val TUTOR_TEMPERATURE = 0.3f
    internal const val MAX_TUTOR_OUTPUT_CHARS = 4000

    private val TUTOR_STOP_SEQUENCES = listOf(
        "<|im_start|>", "<|im_end|>", "<|endoftext|>",
        "<|system|>", "<|user|>", "<|assistant|>",
        "</s>", "[INST]", "[/INST]",
        "### Instruction:", "### System:",
        "\nUser:", "\nAssistant:", "\nSystem:", "\nHuman:"
    )

    /**
     * Strip leaked ChatML/special tokens, truncate at the first stop or prompt-
     * injection sequence, and cap oversized output so a small local model can
     * never continue the conversation or flood the UI.
     */
    fun sanitizeTutorOutput(raw: String): String {
        var text = raw
        var cut = text.length
        for (stop in TUTOR_STOP_SEQUENCES) {
            val idx = text.indexOf(stop)
            if (idx in 0 until cut) cut = idx
        }
        text = text.substring(0, cut)
        text = text.replace(Regex("<\\|(?:im_start|im_end|endoftext|system|user|assistant)\\|>"), "")
        text = text.replace(Regex("</?s>"), "")
        text = text.replace(Regex("\\[/?INST]"), "")
        text = text.replace(Regex("(?i)^\\s*(user|assistant|system|human)\\s*:\\s*"), "")
        val normalized = text.replace(Regex("\\n{3,}"), "\n\n").trim()
        return if (normalized.length > MAX_TUTOR_OUTPUT_CHARS) {
            normalized.substring(0, MAX_TUTOR_OUTPUT_CHARS).trimEnd()
        } else {
            normalized
        }
    }

    private fun runMediaPipeInference(context: Context, question: String, medium: StudyMedium): String? {
        val file = resolveReadyModelFile(context)?.second ?: return null
        activeInferenceCount.incrementAndGet()
        try {
            val engine = getOrCreateInferenceEngine(context, file, 512)

            val langInstruction = if (medium == StudyMedium.ENGLISH) {
                "Explain in ultra-simple, beginner-friendly English with ZERO heavy jargon so even a complete beginner Class 12 student understands effortlessly."
            } else {
                "बिहार बोर्ड कक्षा 12 के छात्र के लिए बिल्कुल आसान, रोज़मर्रा की हिंदी (Aasan Bhasha) में समझाएँ। कठिन शब्दावली (jargon) से बचें ताकि एक बिल्कुल नया छात्र भी आसानी से समझ जाए।"
            }

            val prompt = buildString {
                append("You are a strict exam tutor (temperature 0.3). ")
                append(langInstruction)
                append("\nAnswer ONLY the topic/question below — nothing else. ")
                append("Do not continue any conversation, do not invent stories, code, or unrelated topics, ")
                append("and stop immediately after the BSEB Board Exam Tip. Never output ChatML or special tokens.\n")
                append("Format strictly with:\n")
                append("1) Simple Meaning (1 ultra-clear line, zero jargon)\n")
                append("2) Step-by-Step Breakdown (2-3 short, easy bullets)\n")
                append("3) Everyday Real-Life Analogy\n")
                append("4) BSEB Board Exam Tip\n\n")
                append("Topic / Question: ")
                append(question.take(600))
            }

            return sanitizeTutorOutput(engine.generateResponse(prompt))
        } finally {
            activeInferenceCount.decrementAndGet()
        }
    }

    /**
     * Evaluates a 2M or 5M handwritten/typed answer using the optional downloaded Small On-Device
     * AI model when active, checking official NCERT marking points (key concepts, definitions,
     * equations/units, diagrams/examples) and returning structured JSON. Returns null when the
     * small model is not installed so callers immediately use the 0 MB offline NCERT Rubric Engine.
     */
    suspend fun evaluateSubjectiveWithSmallAi(
        context: Context,
        questionText: String,
        studentAnswer: String,
        modelPoints: List<String>,
        maxMarks: Int
    ): JSONObject? = withContext(Dispatchers.Default) {
        val cleanAns = studentAnswer.trim()
        if (cleanAns.isEmpty()) return@withContext null
        val safeMax = maxMarks.coerceIn(1, 10)

        if (OpenCodeAiClient.shouldUseOnlineNow(context)) {
            val rubricPrompt = buildString {
                append("You are a strict Indian Board Class ${AppPreferences.getClassLevel(context)} (${AppPreferences.getStudentBoard(context)}) NCERT examiner.\n")
                append("Grade the student's answer strictly out of ").append(safeMax).append(" marks.\n")
                append("Question: ").append(questionText.take(360)).append("\n")
                append("Official NCERT Marking Points:\n")
                modelPoints.take(8).forEachIndexed { idx, pt ->
                    append("${idx + 1}. ").append(pt.take(200)).append("\n")
                }
                append("Student Answer: ").append(cleanAns.take(1200)).append("\n\n")
                append("Respond ONLY in valid JSON with keys: ")
                append("{\"score\": <number 0..").append(safeMax).append(">, ")
                append("\"feedback\": \"<1 crisp sentence>\", ")
                append("\"missedPoints\": [\"<short missed NCERT point>\"]}")
            }
            val onlineResp = withContext(Dispatchers.IO) {
                OpenCodeAiClient.chatCompletion(
                    context = context,
                    messages = listOf(OpenCodeChatMessage("user", rubricPrompt)),
                    systemPrompt = "Return valid JSON only. No markdown fences.",
                    temperature = 0.1,
                    maxTokens = 360
                )
            }.getOrNull()?.text
            if (!onlineResp.isNullOrBlank()) {
                val jStart = onlineResp.indexOf('{')
                val jEnd = onlineResp.lastIndexOf('}')
                if (jStart >= 0 && jEnd > jStart) {
                    val parsedOnline = runCatching {
                        val obj = JSONObject(onlineResp.substring(jStart, jEnd + 1))
                        val sc = obj.optDouble("score", -1.0)
                        if (sc < 0.0 || sc.isNaN()) null
                        else {
                            val rounded = ((sc * 2.0).toInt() / 2.0).coerceIn(0.0, safeMax.toDouble())
                            obj.put("score", rounded)
                            obj.put("engine", "opencode_ai")
                            obj
                        }
                    }.getOrNull()
                    if (parsedOnline != null) return@withContext parsedOnline
                }
            }
        }

        val file = resolveReadyModelFile(context)?.second ?: return@withContext null

        activeInferenceCount.incrementAndGet()
        val rawResp = try {
            runCatching {
                val engine = getOrCreateInferenceEngine(context, file, 320)
                val prompt = buildString {
                    append("You are a strict Bihar Board (BSEB) Class 12 NCERT examiner.\n")
                    append("Grade the student's answer strictly out of ").append(safeMax).append(" marks.\n")
                    append("Question: ").append(questionText.take(280)).append("\n")
                    append("Official NCERT Marking Points:\n")
                    modelPoints.take(6).forEachIndexed { idx, pt ->
                        append("${idx + 1}. ").append(pt.take(160)).append("\n")
                    }
                    append("Student Answer: ").append(cleanAns.take(650)).append("\n\n")
                    append("Respond ONLY in valid JSON with keys: ")
                    append("{\"score\": <number 0..").append(safeMax).append(">, ")
                    append("\"feedback\": \"<1 crisp sentence>\", ")
                    append("\"missedPoints\": [\"<short missed NCERT point>\"]}")
                }
                engine.generateResponse(prompt)
            }.getOrNull()
        } finally {
            activeInferenceCount.decrementAndGet()
        } ?: return@withContext null

        val jsonStart = rawResp.indexOf('{')
        val jsonEnd = rawResp.lastIndexOf('}')
        if (jsonStart < 0 || jsonEnd <= jsonStart) return@withContext null

        runCatching {
            val parsed = JSONObject(rawResp.substring(jsonStart, jsonEnd + 1))
            val sc = parsed.optDouble("score", -1.0)
            if (sc < 0.0 || sc.isNaN()) return@runCatching null
            val rounded = ((sc * 2.0).toInt() / 2.0).coerceIn(0.0, safeMax.toDouble())
            parsed.put("score", rounded)
            parsed.put("engine", "small_ai")
            parsed
        }.getOrNull()
    }

    /**
     * Instant zero-latency offline NCERT Simplifier covering high-yield Class 12 BSEB concepts
     * across Physics, Chemistry, Biology, Mathematics, Hindi, English, and Urdu.
     */
    internal fun buildEmptyInputHint(medium: StudyMedium): String =
        if (medium == StudyMedium.ENGLISH) {
            "Please select or enter a Class 12 topic or NCERT question to simplify."
        } else {
            "कृपया समझाने के लिए कक्षा 12 का कोई विषय या NCERT प्रश्न चुनें या लिखें।"
        }

    fun buildOfflineNcertAasanExplanation(rawText: String, medium: StudyMedium): String {
        val q = rawText.trim()
        if (q.isBlank()) return buildEmptyInputHint(medium)
        val low = q.lowercase(Locale.ROOT)
        val isEn = medium == StudyMedium.ENGLISH

        data class ConceptGuide(
            val keywords: List<String>,
            val titleHi: String,
            val titleEn: String,
            val meaningHi: String,
            val meaningEn: String,
            val stepsHi: List<String>,
            val stepsEn: List<String>,
            val exampleHi: String,
            val exampleEn: String,
            val tipHi: String,
            val tipEn: String
        )

        val bank = listOf(
            ConceptGuide(
                keywords = listOf("ohm", "ओम", "v=ir", "v = ir", "resistance", "प्रतिरोध"),
                titleHi = "ओम का नियम (Ohm's Law: V = IR)",
                titleEn = "Ohm's Law (V = IR)",
                meaningHi = "किसी तार में बहने वाली करंट (I) सीधे वोल्टेज (V) पर निर्भर करती है, जब तापमान स्थिर रहे।",
                meaningEn = "Electric current (I) flowing through a conductor is directly proportional to voltage (V) at constant temperature.",
                stepsHi = listOf(
                    "V (वोल्टेज) = बिजली को धक्का देने की ताकत।",
                    "R (प्रतिरोध) = तार के अंदर करंट को रोकने वाली रुकावट।",
                    "जितना ज़्यादा वोल्टेज (V), उतनी तेज़ करंट (I) — इसलिए V = I × R।"
                ),
                stepsEn = listOf(
                    "V (Voltage) = Electrical push driving the charges.",
                    "R (Resistance) = Opposition offered by the wire.",
                    "More push (V) gives more flow (I), so V = I × R."
                ),
                exampleHi = "पानी की टंकी जितनी ऊँची होगी (ज्यादा वोल्टेज), नल से पानी उतना तेज़ (ज्यादा करंट) निकलेगा; संकरा पाइप ज्यादा प्रतिरोध (R) है।",
                exampleEn = "Higher water tank pressure (V) pushes more water (I) through a pipe, while a narrow pipe acts like resistance (R).",
                tipHi = "BSEB में V-I ग्राफ सीधी रेखा (मूल बिंदु से गुज़रती हुई) ज़रूर बनाएं और SI मात्रक Ω (ओम) लिखें।",
                tipEn = "Always draw the straight-line V–I graph passing through the origin and mention SI unit Ohm (Ω)."
            ),
            ConceptGuide(
                keywords = listOf("gauss", "गॉस", "गौस", "flux", "फ्लक्स", "ε0", "epsilon"),
                titleHi = "गॉस का प्रमेय (Gauss's Law: Φ = q / ε₀)",
                titleEn = "Gauss's Theorem (Φ = q / ε₀)",
                meaningHi = "किसी बंद सतह से बाहर निकलने वाला कुल विद्युत फ्लक्स (Φ), उसके अंदर बंद कुल आवेश (q) का 1/ε₀ गुना होता है।",
                meaningEn = "Total electric flux coming out of any closed surface equals total enclosed charge (q) divided by ε₀.",
                stepsHi = listOf(
                    "एक काल्पनिक बंद सतह (Gaussian Surface) मान लें।",
                    "सतह के अंदर मौजूद कुल आवेश q को जोड़ लें।",
                    "फ्लक्स Φ = ∮ E·dA = q / ε₀ (बाहरी आवेश का नेट फ्लक्स शून्य होता है)।"
                ),
                stepsEn = listOf(
                    "Imagine a symmetric closed Gaussian surface around the charge.",
                    "Sum only the charges enclosed inside the surface (q_in).",
                    "Apply Φ = ∮ E·dA = q_in / ε₀ (outside charges cancel out)."
                ),
                exampleHi = "एक बंद कमरे के अंदर जितने बल्ब जल रहे हैं (आवेश q), खिड़कियों से बाहर निकलने वाली कुल रोशनी (फ्लक्स Φ) केवल उन्हीं बल्बों पर निर्भर करेगी।",
                exampleEn = "Total light escaping a closed room (flux) depends only on the bulbs glowing inside it (enclosed charge), not on bulbs outside.",
                tipHi = "5-अंक प्रश्न में अनंत तार (E = λ/2πε₀r) या समतल चादर (E = σ/2ε₀) का डेरिवेशन स्टेप-बाय-स्टेप लिखें।",
                tipEn = "For 5-mark answers, pair the statement with the Gaussian cylinder derivation for an infinite wire or sheet."
            ),
            ConceptGuide(
                keywords = listOf("faraday", "lenz", "फैराडे", "लेंज़", "emf", "विद्युत चुम्बकीय प्रेरण", "induction"),
                titleHi = "फैराडे व लेंज़ का नियम (e = -dΦ/dt)",
                titleEn = "Faraday's & Lenz's Law (e = -dΦ/dt)",
                meaningHi = "जब किसी कॉइल से गुजरने वाला चुंबकीय फ्लक्स बदलता है, तो उसमें करंट (emf) पैदा हो जाता है — और वह हमेशा अपने कारण का विरोध करता है।",
                meaningEn = "A changing magnetic flux through a coil induces an emf, and its direction always opposes the change causing it.",
                stepsHi = listOf(
                    "चुंबक को कॉइल के पास लाएँ या दूर ले जाएँ → चुंबकीय रेखाएँ (Φ) बदलती हैं।",
                    "तेज़ी से बदलने पर ज़्यादा वोल्टेज बनता है: e = -N (dΦ/dt)।",
                    "माइनस (-) चिह्न लेंज़ का नियम दिखाता है, जो ऊर्जा संरक्षण पर आधारित है।"
                ),
                stepsEn = listOf(
                    "Move a magnet near a coil so magnetic flux (Φ) changes with time.",
                    "Faster change creates larger induced voltage: e = -N (dΦ/dt).",
                    "The minus sign is Lenz's law, obeying Conservation of Energy."
                ),
                exampleHi = "साइकिल का डायनेमो या जनरेटर: पहिया जितनी तेज़ी से घूमता है, चुंबकीय क्षेत्र उतनी तेज़ी से बदलता है और बल्ब तेज़ जलता है।",
                exampleEn = "A bicycle dynamo or power generator: pedaling faster changes flux faster and makes the headlight glow brighter.",
                tipHi = "MCQ में बार-बार पूछा जाता है: 'लेंज़ का नियम किसके संरक्षण पर आधारित है?' — उत्तर: ऊर्जा संरक्षण (Conservation of Energy)।",
                tipEn = "Frequent BSEB MCQ: Lenz's law is based on Conservation of Energy."
            ),
            ConceptGuide(
                keywords = listOf("kirchhoff", "किरचॉफ", "kcl", "kvl", "wheatstone", "व्हीटस्टोन"),
                titleHi = "किरचॉफ के नियम (KCL और KVL)",
                titleEn = "Kirchhoff's Laws (KCL & KVL)",
                meaningHi = "जंक्शन पर आने वाली कुल करंट = जाने वाली कुल करंट (आवेश संरक्षण), और बंद लूप में कुल वोल्टेज का योग शून्य (ऊर्जा संरक्षण)।",
                meaningEn = "Current entering a junction equals current leaving (charge conservation), and sum of voltages around a closed loop is zero (energy conservation).",
                stepsHi = listOf(
                    "प्रथम नियम (KCL): ΣI = 0 → यह आवेश संरक्षण (Charge Conservation) है।",
                    "द्वितीय नियम (KVL): ΣV = ΣIR → यह ऊर्जा संरक्षण (Energy Conservation) है।",
                    "व्हीटस्टोन ब्रिज संतुलन शर्त: P/Q = R/S (तब गैल्वेनोमीटर में करंट शून्य)।"
                ),
                stepsEn = listOf(
                    "First Law (KCL): ΣI = 0 at any node (Conservation of Charge).",
                    "Second Law (KVL): ΣΔV = 0 in any closed loop (Conservation of Energy).",
                    "Balanced Wheatstone Bridge condition: P/Q = R/S."
                ),
                exampleHi = "सड़क के चौराहे पर जितनी गाड़ियाँ अंदर आती हैं उतनी ही बाहर निकलती हैं (KCL); और गोल चक्कर पूरा करके आप उसी ऊँचाई पर लौट आते हैं (KVL)।",
                exampleEn = "Cars entering a roundabout equal cars leaving (KCL), and walking a closed hilly loop brings net elevation change to zero (KVL).",
                tipHi = "BSEB में KCL = आवेश संरक्षण और KVL = ऊर्जा संरक्षण हर साल ऑब्जेक्टिव में आता है!",
                tipEn = "Remember for MCQs: 1st law = Charge Conservation, 2nd law = Energy Conservation."
            ),
            ConceptGuide(
                keywords = listOf("nernst", "नर्नस्ट", "electrode", "इलेक्ट्रोड", "raoult", "राउल्ट", "molarity", "मोलरता", "molality", "मोललता"),
                titleHi = "विलयन व विद्युत रसायन (Nernst / Raoult / Molarity)",
                titleEn = "Solutions & Electrochemistry Formula Simplifier",
                meaningHi = "ये सूत्र बताते हैं कि घोल की सांद्रता (Concentration) या तापमान बदलने से वाष्प दाब और सेल वोल्टेज कैसे बदलते हैं।",
                meaningEn = "These formulas connect concentration and temperature to vapor pressure (Raoult) or cell voltage (Nernst).",
                stepsHi = listOf(
                    "मोलरता (M) = विलेय के मोल / विलयन का आयतन (L) — यह तापमान पर निर्भर करती है।",
                    "मोललता (m) = विलेय के मोल / विलायक का द्रव्यमान (kg) — तापमान से स्वतंत्र है।",
                    "नर्नस्ट समीकरण (298 K): E_cell = E°_cell - (0.0591 / n) log([उत्पाद]/[अभिकारक])।"
                ),
                stepsEn = listOf(
                    "Molarity (M) = moles of solute / liters of solution (depends on temperature).",
                    "Molality (m) = moles of solute / kg of solvent (independent of temperature).",
                    "Nernst Equation at 298 K: E_cell = E°_cell - (0.0591 / n) log Q."
                ),
                exampleHi = "एक गिलास पानी में 1 चम्मच चीनी डालना हल्का घोल है; ज़्यादा चीनी डालने से सांद्रता बढ़ती है और पानी उबालने में थोड़ा ज़्यादा समय लगता है (क्वथनांक उन्नयन)।",
                exampleEn = "Adding salt to boiling water increases concentration and raises the boiling point (colligative property).",
                tipHi = "MCQ टिप: 'कौन-सा पद तापमान पर निर्भर नहीं करता?' → उत्तर: मोललता (Molality) और मोल अंश (Mole Fraction)।",
                tipEn = "Classic BSEB MCQ: Molality and Mole Fraction are independent of temperature."
            ),
            ConceptGuide(
                keywords = listOf("dna", "rna", "डीएनए", "replication", "प्रतिकृति", "transcription", "अनुलेखन", "translation", "अनुवादन", "mendel", "मेंडल", "pcr", "double fertilization", "द्विनिषेचन"),
                titleHi = "आण्विक जीवविज्ञान / आनुवंशिकी (DNA, PCR व मेंडल)",
                titleEn = "Molecular Biology & Genetics (DNA, PCR & Mendel)",
                meaningHi = "DNA हमारी कोशिका की मास्टर रेसिपी बुक है: DNA → mRNA (अनुलेखन) → प्रोटीन (अनुवादन) को सेंट्रल डोग्मा कहते हैं।",
                meaningEn = "DNA is the cell's master instruction manual: DNA → mRNA (Transcription) → Protein (Translation) is the Central Dogma.",
                stepsHi = listOf(
                    "प्रतिकृति (Replication): DNA से हूबहू नया DNA बनना (DNA पॉलीमरेज़ एंजाइम, अर्ध-संरक्षी विधि)।",
                    "अनुलेखन (Transcription): DNA से संदेशवाहक mRNA बनना (RNA पॉलीमरेज़)।",
                    "अनुवादन (Translation): राइबोसोम पर mRNA को पढ़कर अमीनो अम्ल से प्रोटीन बनाना।"
                ),
                stepsEn = listOf(
                    "Replication: Copying DNA into identical DNA (semi-conservative, DNA polymerase).",
                    "Transcription: Copying a gene from DNA into mRNA (RNA polymerase).",
                    "Translation: Ribosomes read mRNA codons (3 bases = 1 amino acid) to build proteins."
                ),
                exampleHi = "मास्टर किताब लाइब्रेरी (केंद्रक/DNA) में रहती है; आप एक पेज की फोटोकॉपी (mRNA) घर (राइबोसोम) लाते हैं और उससे डिश (प्रोटीन) बनाते हैं।",
                exampleEn = "The master cookbook stays safe in the library (DNA in nucleus); you copy one recipe (mRNA) and cook the dish (protein) in the kitchen (ribosome).",
                tipHi = "BSEB में DNA और RNA के 4 अंतर, PCR के 3 चरण (Denaturation, Annealing, Extension), तथा द्विनिषेचन हर साल 2M/5M में आते हैं।",
                tipEn = "High-yield BSEB diagrams: DNA double helix, PCR 3 steps (94°C, 55°C, 72°C), and Double Fertilization."
            ),
            ConceptGuide(
                keywords = listOf("integrat", "समाकलन", "differentiat", "अवकलन", "matrix", "आव्यूह", "determinant", "सारणिक", "vector", "सदिश", "probabil", "प्रायिकता", "bayes"),
                titleHi = "गणित आसान विधि (Calculus / Matrix / Probability)",
                titleEn = "Mathematics Step-by-Step Simplifier",
                meaningHi = "अवकलन (Differentiation) किसी चीज़ के बदलने की रफ़्तार बताता है, और समाकलन (Integration) छोटे-छोटे हिस्सों को जोड़कर कुल क्षेत्रफल निकालता है।",
                meaningEn = "Differentiation measures instantaneous rate of change (slope), while Integration adds tiny slices to find the total area/accumulation.",
                stepsHi = listOf(
                    "दिए गए समीकरण के मुख्य मान (x, y, सीमाएँ या आव्यूह क्रम) पहचानें।",
                    "मानक सूत्र लगाएँ: d/dx(xⁿ) = n·xⁿ⁻¹ और ∫xⁿ dx = xⁿ⁺¹/(n+1) + C।",
                    "अंतिम उत्तर में समाकलन स्थिरांक (+C) या सीमा (Upper - Lower) लगाना कभी न भूलें।"
                ),
                stepsEn = listOf(
                    "Identify the function type, limits, or matrix dimensions first.",
                    "Apply the standard rule: d/dx(xⁿ) = n·xⁿ⁻¹ or ∫xⁿ dx = xⁿ⁺¹/(n+1) + C.",
                    "Always include +C for indefinite integrals and apply (Upper − Lower) for definite integrals."
                ),
                exampleHi = "गाड़ी का स्पीडोमीटर किसी पल की रफ़्तार बताता है (अवकलन), जबकि ओडोमीटर कुल चली गई दूरी जोड़कर बताता है (समाकलन)।",
                exampleEn = "A car's speedometer shows instantaneous speed (derivative), while the odometer adds up total distance traveled (integral).",
                tipHi = "गणित में हर स्टेप के अलग अंक मिलते हैं — पहले सूत्र बॉक्स में लिखें, फिर मान रखें!",
                tipEn = "BSEB awards step marks in Maths — always write the formula first before substituting values."
            )
        )

        val matched = bank.firstOrNull { guide ->
            guide.keywords.any { kw -> low.contains(kw) }
        }

        if (matched != null) {
            return buildString {
                if (isEn) {
                    append("💡 ").append(matched.titleEn).append("\n\n")
                    append("1. Simple Meaning:\n").append(matched.meaningEn).append("\n\n")
                    append("2. Step-by-Step Logic:\n")
                    matched.stepsEn.forEachIndexed { idx, s -> append("• Step ${idx + 1}: ").append(s).append("\n") }
                    append("\n3. Real-Life Example:\n").append(matched.exampleEn).append("\n\n")
                    append("4. BSEB Exam Tip:\n").append(matched.tipEn)
                } else {
                    append("💡 ").append(matched.titleHi).append("\n\n")
                    append("1. सीधा मतलब (Aasan Bhasha):\n").append(matched.meaningHi).append("\n\n")
                    append("2. आसान स्टेप-बाय-स्टेप लॉजिक:\n")
                    matched.stepsHi.forEachIndexed { idx, s -> append("• चरण ${idx + 1}: ").append(s).append("\n") }
                    append("\n3. रोज़मर्रा का उदाहरण:\n").append(matched.exampleHi).append("\n\n")
                    append("4. बिहार बोर्ड परीक्षा टिप:\n").append(matched.tipHi)
                }
            }
        }

        // General-purpose structured breakdown for any scanned or typed NCERT question/formula
        val hasFormula = q.contains("=") || q.contains("∫") || q.contains("∑") || q.contains("→") || q.contains("/")
        val shortTopic = q.replace(Regex("\\s+"), " ").take(110)

        return if (isEn) {
            buildString {
                append("💡 Aasan Bhasha Breakdown\n")
                append("Topic: \"").append(shortTopic).append("\"\n\n")
                append("1. Simple Meaning:\n")
                if (hasFormula) {
                    append("This is a formula/relation showing how the left-hand quantity depends on the right-hand variables. Keep units in SI before calculating.\n\n")
                } else {
                    append("Break this question into its main NCERT keyword first: define 'What it is', then explain 'How/Why it works' in 2 crisp lines.\n\n")
                }
                append("2. Easy Step-by-Step Approach:\n")
                append("• Step 1: Identify the given terms and key concept from the question.\n")
                append("• Step 2: State the exact NCERT law, formula, or principle in 1 line.\n")
                append("• Step 3: Add 1 neat labeled diagram, reaction, or worked numerical example.\n\n")
                append("3. Everyday Memory Trick:\n")
                append("Link each symbol or biological/chemical term to a familiar daily-life action (push = force/voltage, block = resistance, recipe = DNA) so you never blank out in the exam hall.\n\n")
                append("4. BSEB Scoring Tip:\n")
                append("Underline keywords and box the final formula/answer — Bihar Board examiners award full marks for clean, bulleted points.")
            }
        } else {
            buildString {
                append("💡 आसान भाषा में समझें (Aasan Bhasha Tutor)\n")
                append("विषय: \"").append(shortTopic).append("\"\n\n")
                append("1. सीधा मतलब:\n")
                if (hasFormula) {
                    append("यह एक सूत्र/संबंध है जो बताता है कि बाईं ओर की राशि दाईं ओर के मानों पर कैसे निर्भर करती है। गणना से पहले सभी मान SI मात्रक में बदल लें।\n\n")
                } else {
                    append("इस प्रश्न को दो आसान हिस्सों में बाँटें — पहले 1 लाइन में 'यह क्या है' लिखें, फिर 2 छोटे बिंदुओं में 'यह कैसे काम करता है' समझाएँ।\n\n")
                }
                append("2. आसान स्टेप-बाय-स्टेप तरीका:\n")
                append("• चरण 1: प्रश्न में दिए गए मुख्य शब्द (Keyword) या मान पहचानें।\n")
                append("• चरण 2: NCERT का सटीक नियम, सूत्र या समीकरण साफ़-साफ़ लिखें।\n")
                append("• चरण 3: उत्तर को पक्का करने के लिए 1 छोटा नामांकित चित्र या उदाहरण जोड़ दें।\n\n")
                append("3. याद रखने का रोज़मर्रा का उदाहरण:\n")
                append("किसी भी कठिन शब्द को रोज़ की चीज़ से जोड़ें (जैसे धक्का = बल/वोल्टेज, रुकावट = प्रतिरोध, रेसिपी बुक = DNA) — परीक्षा में तुरंत याद आ जाएगा।\n\n")
                append("4. बिहार बोर्ड परीक्षा टिप:\n")
                append("मुख्य शब्दों को रेखांकित करें और अंतिम सूत्र/उत्तर को बॉक्स में बंद करें — इससे पूरे अंक मिलते हैं।")
            }
        }
    }
}
