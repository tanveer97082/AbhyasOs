package com.bseb.revisionnotes

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Log
import com.googlecode.tesseract.android.TessBaseAPI
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.atomic.AtomicInteger

/**
 * On-demand offline Urdu (Nastaliq / Arabic script) OCR powered by Tesseract4Android.
 * Downloads `urd.traineddata` (~4.5 MB) once into `filesDir/tessdata/` on first Urdu scan
 * so the base APK stays lightweight while subsequent Urdu scans work 100% offline.
 */
object UrduOcrHelper {

    private const val TAG = "UrduOcrHelper"
    private const val TESSDATA_DIR = "tessdata"
    private const val URDU_LANG = "urd"
    private const val URDU_MODEL_FILE = "urd.traineddata"
    private const val MIN_VALID_MODEL_BYTES = 500_000L
    private const val MAX_MODEL_BYTES = 25L * 1024L * 1024L

    private val MODEL_URLS = listOf(
        "https://github.com/tesseract-ocr/tessdata_fast/raw/main/urd.traineddata",
        "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/urd.traineddata"
    )
    private val ALLOWED_HOSTS = setOf(
        "github.com",
        "raw.githubusercontent.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
        "github-releases.githubusercontent.com"
    )

    private val activeOcrCount = AtomicInteger(0)

    fun clearCacheIfIdle(context: Context? = null): Boolean {
        if (activeOcrCount.get() > 0) return false
        context?.let {
            runCatching { File(it.applicationContext.cacheDir, "ocr_captures").deleteRecursively() }
        }
        return true
    }

    private fun isAllowedOcrUrl(rawUrl: String): Boolean {
        return try {
            val url = URL(rawUrl)
            if (!url.protocol.equals("https", ignoreCase = true)) return false
            val host = url.host.lowercase(Locale.US)
            host in ALLOWED_HOSTS || host.endsWith(".release-assets.githubusercontent.com")
        } catch (_: Exception) {
            false
        }
    }

    private fun openFollowingHttpsRedirects(startUrl: String): HttpURLConnection {
        var currentUrl = startUrl
        var redirects = 0
        while (redirects < 5) {
            if (!isAllowedOcrUrl(currentUrl)) {
                throw IllegalStateException("Blocked redirect to untrusted host")
            }
            val url = URL(currentUrl)
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 15000
                readTimeout = 30000
                instanceFollowRedirects = false
                setRequestProperty("User-Agent", "BSEB-Topper-Studio-Android-OCR")
            }
            val code = conn.responseCode
            if (code in 301..308) {
                val location = conn.getHeaderField("Location").orEmpty()
                conn.disconnect()
                if (location.isBlank()) throw IllegalStateException("Empty redirect location")
                currentUrl = URL(url, location).toString()
                redirects++
            } else {
                return conn
            }
        }
        throw IllegalStateException("Too many redirects while downloading Urdu OCR model")
    }

    private fun modelFile(context: Context): File {
        val tessDir = File(context.applicationContext.filesDir, TESSDATA_DIR)
        return File(tessDir, URDU_MODEL_FILE)
    }

    fun isUrduModelReady(context: Context): Boolean {
        val file = modelFile(context)
        return file.isFile && file.canRead() && file.length() >= MIN_VALID_MODEL_BYTES
    }

    suspend fun recognizeUrduFromUri(
        context: Context,
        uri: Uri,
        onStatus: ((String) -> Unit)? = null
    ): String = withContext(Dispatchers.IO) {
        val appContext = context.applicationContext
        ensureUrduModelAvailable(appContext, onStatus)
        val bitmap = decodeScaledBitmap(appContext, uri)
            ?: throw IllegalStateException("Unable to decode image for Urdu OCR.")
        try {
            runTesseractUrdu(appContext, bitmap)
        } finally {
            if (!bitmap.isRecycled) bitmap.recycle()
        }
    }

    suspend fun recognizeUrduFromBitmap(
        context: Context,
        bitmap: Bitmap,
        onStatus: ((String) -> Unit)? = null
    ): String = withContext(Dispatchers.IO) {
        val appContext = context.applicationContext
        ensureUrduModelAvailable(appContext, onStatus)
        val argbBitmap = if (bitmap.config == Bitmap.Config.ARGB_8888) {
            bitmap
        } else {
            bitmap.copy(Bitmap.Config.ARGB_8888, false)
        }
        try {
            runTesseractUrdu(appContext, argbBitmap)
        } finally {
            if (argbBitmap !== bitmap && !argbBitmap.isRecycled) {
                argbBitmap.recycle()
            }
        }
    }

    @Synchronized
    private fun ensureUrduModelAvailable(context: Context, onStatus: ((String) -> Unit)?) {
        val target = modelFile(context)
        if (target.isFile && target.length() >= MIN_VALID_MODEL_BYTES) {
            return
        }
        val tessDir = target.parentFile ?: File(context.filesDir, TESSDATA_DIR)
        if (!tessDir.exists() && !tessDir.mkdirs()) {
            throw IllegalStateException("Could not create tessdata directory.")
        }

        onStatus?.invoke("⬇️ Downloading Urdu OCR model (urd.traineddata ~4.5 MB)...")
        var lastError: Exception? = null
        val partFile = File(tessDir, "$URDU_MODEL_FILE.part")

        for (candidateUrl in MODEL_URLS) {
            var conn: HttpURLConnection? = null
            try {
                conn = openFollowingHttpsRedirects(candidateUrl)
                val code = conn.responseCode
                if (code !in 200..299) {
                    throw IllegalStateException("HTTP $code while downloading Urdu OCR data")
                }
                if (!isAllowedOcrUrl(conn.url.toString())) {
                    throw IllegalStateException("Blocked redirect to untrusted host")
                }

                var downloaded = 0L
                BufferedInputStream(conn.inputStream).use { input ->
                    FileOutputStream(partFile).use { output ->
                        val buf = ByteArray(16 * 1024)
                        while (true) {
                            val n = input.read(buf)
                            if (n <= 0) break
                            downloaded += n
                            if (downloaded > MAX_MODEL_BYTES) {
                                throw IllegalStateException("Urdu OCR model exceeds expected size limit.")
                            }
                            output.write(buf, 0, n)
                        }
                        output.flush()
                    }
                }

                if (partFile.length() < MIN_VALID_MODEL_BYTES) {
                    partFile.delete()
                    throw IllegalStateException("Downloaded Urdu OCR model was incomplete.")
                }
                val expectedSha = conn.getHeaderField("X-Checksum-Sha256")?.trim()?.lowercase()
                val actualSha = java.security.MessageDigest.getInstance("SHA-256").let { md ->
                    partFile.inputStream().use { inp ->
                        val buf = ByteArray(16 * 1024)
                        while (true) {
                            val r = inp.read(buf)
                            if (r <= 0) break
                            md.update(buf, 0, r)
                        }
                    }
                    md.digest().joinToString("") { "%02x".format(it) }
                }
                if (!expectedSha.isNullOrBlank() && expectedSha.length == 64 && actualSha != expectedSha) {
                    partFile.delete()
                    throw IllegalStateException("Urdu OCR model SHA-256 mismatch.")
                }
                if (target.exists()) target.delete()
                if (!partFile.renameTo(target)) {
                    partFile.copyTo(target, overwrite = true)
                    partFile.delete()
                }
                File(target.parentFile, "${target.name}.sha256").writeText(actualSha)
                onStatus?.invoke("✓ Urdu OCR model ready offline. Reading text...")
                return
            } catch (ex: Exception) {
                Log.w(TAG, "Urdu model download attempt failed for $candidateUrl", ex)
                partFile.delete()
                lastError = ex
            } finally {
                conn?.disconnect()
            }
        }

        throw IllegalStateException(
            lastError?.localizedMessage
                ?: "Internet connection required once to download Urdu OCR model (~4.5 MB)."
        )
    }

    private fun runTesseractUrdu(context: Context, bitmap: Bitmap): String {
        activeOcrCount.incrementAndGet()
        val dataPath = context.filesDir.absolutePath
        val tess = TessBaseAPI()
        return try {
            val initialized = tess.init(dataPath, URDU_LANG)
            if (!initialized) {
                throw IllegalStateException("Could not initialize Urdu OCR engine.")
            }
            tess.setImage(bitmap)
            tess.getUTF8Text()
                ?.lines()
                ?.map { it.trim() }
                ?.filter { it.isNotEmpty() }
                ?.joinToString("\n")
                .orEmpty()
                .trim()
        } finally {
            runCatching { tess.recycle() }
            activeOcrCount.decrementAndGet()
        }
    }

    private fun decodeScaledBitmap(context: Context, uri: Uri): Bitmap? {
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, boundsOpts)
        }
        val maxDim = 2048
        var sampleSize = 1
        while (boundsOpts.outWidth / sampleSize > maxDim || boundsOpts.outHeight / sampleSize > maxDim) {
            sampleSize *= 2
        }
        val decodeOpts = BitmapFactory.Options().apply {
            inSampleSize = sampleSize
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        return context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, decodeOpts)
        }
    }
}
