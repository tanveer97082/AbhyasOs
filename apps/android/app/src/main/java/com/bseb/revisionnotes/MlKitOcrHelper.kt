package com.bseb.revisionnotes

import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import android.util.Log
import com.google.android.gms.tasks.Task
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.devanagari.DevanagariTextRecognizerOptions
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.util.concurrent.atomic.AtomicInteger
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * Lightweight unbundled on-device ML Kit OCR helper supporting both Hindi (Devanagari)
 * and English/Math/Formula (Latin) scripts via Google Play Services ML Kit.
 * Models (~2-4 MB) download on-demand only on first scan tap — zero base APK bloat.
 */
object MlKitOcrHelper {

    private const val TAG = "MlKitOcrHelper"
    private val DEVANAGARI_REGEX = Regex("[\\u0900-\\u097F]")
    private val FORMULA_OR_SCI_REGEX = Regex("[=^*/+]|\\b[A-Z][a-z]?\\d\\b|\\b(DNA|RNA|ATP|PCR|EMF|LCR|BOD|GPP|NPP|SI|pH|sin|cos|tan|log)\\b")

    private val activeOcrCount = AtomicInteger(0)

    fun clearCacheIfIdle(): Boolean {
        return activeOcrCount.get() == 0
    }

    suspend fun recognizeFromUri(context: Context, imageUri: Uri): String = withContext(Dispatchers.Default) {
        val image = withContext(Dispatchers.IO) {
            InputImage.fromFilePath(context, imageUri)
        }
        recognizeImage(image)
    }

    suspend fun recognizeFromBitmap(bitmap: Bitmap): String = withContext(Dispatchers.Default) {
        val image = InputImage.fromBitmap(bitmap, 0)
        recognizeImage(image)
    }

    private suspend fun recognizeImage(image: InputImage): String {
        activeOcrCount.incrementAndGet()
        val devanagariRecognizer = TextRecognition.getClient(DevanagariTextRecognizerOptions.Builder().build())
        val latinRecognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        try {
            val devText = runCatching { awaitTask(devanagariRecognizer.process(image)).text.trim() }
                .onFailure { Log.w(TAG, "Devanagari OCR fallback triggered", it) }
                .getOrDefault("")
            val latinText = runCatching { awaitTask(latinRecognizer.process(image)).text.trim() }
                .onFailure { Log.w(TAG, "Latin OCR fallback triggered", it) }
                .getOrDefault("")

            return chooseBestTranscript(devText, latinText)
        } finally {
            runCatching { devanagariRecognizer.close() }
            runCatching { latinRecognizer.close() }
            activeOcrCount.decrementAndGet()
        }
    }

    private fun chooseBestTranscript(devText: String, latinText: String): String {
        if (devText.isBlank()) return cleanOcrText(latinText)
        if (latinText.isBlank()) return cleanOcrText(devText)

        val devHindiCount = DEVANAGARI_REGEX.findAll(devText).count()
        // If meaningful Hindi script is present, use Devanagari transcript and preserve any
        // extra mathematical equations / scientific formulas recognized cleanly by Latin OCR.
        if (devHindiCount >= 3) {
            val devNormalized = devText.lowercase()
            val extraFormulaLines = latinText.lines()
                .map { it.trim() }
                .filter { line ->
                    line.length >= 3 &&
                        FORMULA_OR_SCI_REGEX.containsMatchIn(line) &&
                        !devNormalized.contains(line.lowercase())
                }
                .distinct()
                .take(4)
            val merged = if (extraFormulaLines.isNotEmpty()) {
                devText + "\n" + extraFormulaLines.joinToString("\n")
            } else {
                devText
            }
            return cleanOcrText(merged)
        }

        return cleanOcrText(if (latinText.length >= devText.length) latinText else devText)
    }

    private fun cleanOcrText(raw: String): String {
        return raw
            .replace("\r\n", "\n")
            .replace(Regex("[ \\t]+"), " ")
            .replace(Regex("\\n{3,}"), "\n\n")
            .trim()
    }

    private suspend fun awaitTask(task: Task<Text>): Text = suspendCancellableCoroutine { cont ->
        task.addOnSuccessListener { result ->
            if (cont.isActive) cont.resume(result)
        }.addOnFailureListener { error ->
            if (cont.isActive) cont.resumeWithException(error)
        }.addOnCanceledListener {
            if (cont.isActive) cont.cancel()
        }
    }
}
