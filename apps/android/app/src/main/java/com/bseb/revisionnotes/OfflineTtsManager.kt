package com.bseb.revisionnotes

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import java.util.Locale
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Lightweight 100% offline Android Text-to-Speech manager supporting Hindi (Devanagari),
 * English (India/US), and Urdu (RTL/Arabic script) for the Floating AI Tutor and WebViews.
 */
object OfflineTtsManager {

    private const val TAG = "OfflineTtsManager"
    private val mainHandler = Handler(Looper.getMainLooper())
    private val devanagariRegex = Regex("[\\u0900-\\u097F]")
    private val urduRegex = Regex("[\\u0600-\\u06FF]")
    private val speakingFlag = AtomicBoolean(false)

    @Volatile
    private var tts: TextToSpeech? = null

    @Volatile
    private var isInitialized = false

    @Volatile
    private var currentSpeechRate = 1.0f

    @Volatile
    private var pendingUtterance: PendingSpeech? = null

    @Volatile
    private var activeCallback: ((Boolean) -> Unit)? = null

    private data class PendingSpeech(
        val text: String,
        val langCode: String,
        val speechRate: Float,
        val onStateChanged: ((Boolean) -> Unit)?
    )

    @Synchronized
    fun speak(
        context: Context,
        text: String,
        langCode: String = "",
        speechRate: Float = 1.0f,
        onStateChanged: ((Boolean) -> Unit)? = null
    ) {
        val cleanText = sanitizeForSpeech(text)
        if (cleanText.isBlank()) {
            stop()
            dispatchState(onStateChanged, false)
            return
        }

        val clampedRate = speechRate.coerceIn(0.75f, 1.75f)
        currentSpeechRate = clampedRate
        val appContext = context.applicationContext

        if (tts == null) {
            pendingUtterance = PendingSpeech(cleanText, langCode, clampedRate, onStateChanged)
            isInitialized = false
            try {
                tts = TextToSpeech(appContext) { status ->
                    handleInitComplete(status)
                }
            } catch (ex: Exception) {
                Log.e(TAG, "Failed to initialize Android TextToSpeech", ex)
                pendingUtterance = null
                speakingFlag.set(false)
                dispatchState(onStateChanged, false)
            }
            return
        }

        if (!isInitialized) {
            pendingUtterance = PendingSpeech(cleanText, langCode, clampedRate, onStateChanged)
            return
        }

        speakNow(cleanText, langCode, clampedRate, onStateChanged)
    }

    @Synchronized
    fun setSpeechRate(context: Context, rate: Float) {
        val clamped = rate.coerceIn(0.75f, 1.75f)
        currentSpeechRate = clamped
        AppPreferences.setTtsSpeechRate(context.applicationContext, clamped)
        runCatching { tts?.setSpeechRate(clamped) }
    }

    @Synchronized
    fun stop() {
        pendingUtterance = null
        val prevCallback = activeCallback
        activeCallback = null
        speakingFlag.set(false)
        runCatching { tts?.stop() }
        if (prevCallback != null) {
            dispatchState(prevCallback, false)
        }
    }

    fun isSpeaking(): Boolean {
        val engineSpeaking = runCatching { tts?.isSpeaking == true }.getOrDefault(false)
        return speakingFlag.get() || engineSpeaking
    }

    @Synchronized
    private fun handleInitComplete(status: Int) {
        val pending = pendingUtterance
        pendingUtterance = null
        if (status != TextToSpeech.SUCCESS) {
            Log.w(TAG, "TextToSpeech initialization failed with status=$status")
            isInitialized = false
            speakingFlag.set(false)
            dispatchState(pending?.onStateChanged, false)
            return
        }
        isInitialized = true
        tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {
                speakingFlag.set(true)
                dispatchState(activeCallback, true)
            }

            override fun onDone(utteranceId: String?) {
                if (utteranceId?.endsWith("_last") == true) {
                    speakingFlag.set(false)
                    val cb = activeCallback
                    activeCallback = null
                    dispatchState(cb, false)
                }
            }

            @Deprecated("Deprecated in Android API 21")
            override fun onError(utteranceId: String?) {
                speakingFlag.set(false)
                val cb = activeCallback
                activeCallback = null
                dispatchState(cb, false)
            }

            override fun onError(utteranceId: String?, errorCode: Int) {
                speakingFlag.set(false)
                val cb = activeCallback
                activeCallback = null
                dispatchState(cb, false)
            }
        })

        if (pending != null) {
            speakNow(pending.text, pending.langCode, pending.speechRate, pending.onStateChanged)
        }
    }

    private fun speakNow(
        text: String,
        langCode: String,
        speechRate: Float,
        onStateChanged: ((Boolean) -> Unit)?
    ) {
        val engine = tts ?: run {
            speakingFlag.set(false)
            dispatchState(onStateChanged, false)
            return
        }

        val prevCallback = activeCallback
        if (prevCallback != null && prevCallback !== onStateChanged) {
            dispatchState(prevCallback, false)
        }
        activeCallback = onStateChanged

        selectBestLocale(engine, text, langCode)
        engine.setSpeechRate(speechRate.coerceIn(0.75f, 1.75f))

        val maxChunk = runCatching { TextToSpeech.getMaxSpeechInputLength() }
            .getOrDefault(3500)
            .coerceIn(400, 3500)
        val chunks = splitIntoChunks(text, maxChunk)
        if (chunks.isEmpty()) {
            speakingFlag.set(false)
            activeCallback = null
            dispatchState(onStateChanged, false)
            return
        }

        val sessionPrefix = UUID.randomUUID().toString().take(8)
        speakingFlag.set(true)
        dispatchState(onStateChanged, true)

        var queuedAny = false
        chunks.forEachIndexed { idx, chunk ->
            val queueMode = if (idx == 0) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
            val suffix = if (idx == chunks.lastIndex) "_last" else "_$idx"
            val result = runCatching {
                engine.speak(chunk, queueMode, null, "${sessionPrefix}${suffix}")
            }.getOrDefault(TextToSpeech.ERROR)
            if (result == TextToSpeech.SUCCESS) {
                queuedAny = true
            }
        }

        if (!queuedAny) {
            speakingFlag.set(false)
            activeCallback = null
            dispatchState(onStateChanged, false)
        }
    }

    private fun selectBestLocale(engine: TextToSpeech, text: String, langCode: String) {
        val code = langCode.trim().lowercase(Locale.US)
        val candidates = when {
            code.startsWith("ur") || (code.isEmpty() && urduRegex.containsMatchIn(text)) -> listOf(
                Locale("ur", "IN"),
                Locale("ur", "PK"),
                Locale("hi", "IN"),
                Locale("en", "IN"),
                Locale.US
            )
            code.startsWith("hi") || (code.isEmpty() && devanagariRegex.containsMatchIn(text)) -> listOf(
                Locale("hi", "IN"),
                Locale("en", "IN"),
                Locale.US
            )
            code.startsWith("en") -> listOf(
                Locale("en", "IN"),
                Locale.US,
                Locale.UK
            )
            else -> listOf(
                Locale("en", "IN"),
                Locale("hi", "IN"),
                Locale.US
            )
        }

        for (locale in candidates) {
            val availability = runCatching { engine.setLanguage(locale) }.getOrDefault(TextToSpeech.LANG_NOT_SUPPORTED)
            if (availability != TextToSpeech.LANG_MISSING_DATA && availability != TextToSpeech.LANG_NOT_SUPPORTED) {
                return
            }
        }
    }

    private fun sanitizeForSpeech(raw: String): String {
        return raw
            .replace(Regex("[✦🤖📷📋💡🔊⏹⚡✂️🎯📌✓✕—]+"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    private fun splitIntoChunks(text: String, maxLen: Int): List<String> {
        if (text.length <= maxLen) return listOf(text)
        val out = mutableListOf<String>()
        var start = 0
        while (start < text.length) {
            val hardEnd = (start + maxLen).coerceAtMost(text.length)
            if (hardEnd == text.length) {
                out.add(text.substring(start).trim())
                break
            }
            var splitAt = text.lastIndexOf('\n', hardEnd)
            if (splitAt <= start) splitAt = text.lastIndexOf('।', hardEnd)
            if (splitAt <= start) splitAt = text.lastIndexOf('.', hardEnd)
            if (splitAt <= start) splitAt = text.lastIndexOf(' ', hardEnd)
            if (splitAt <= start) splitAt = hardEnd
            val part = text.substring(start, splitAt).trim()
            if (part.isNotEmpty()) out.add(part)
            start = if (splitAt < text.length && (text[splitAt] == ' ' || text[splitAt] == '\n')) splitAt + 1 else splitAt
        }
        return out.filter { it.isNotBlank() }
    }

    private fun dispatchState(callback: ((Boolean) -> Unit)?, isPlaying: Boolean) {
        if (callback == null) return
        mainHandler.post {
            runCatching { callback.invoke(isPlaying) }
        }
    }
}
