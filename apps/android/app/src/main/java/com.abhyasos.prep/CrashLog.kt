package com.abhyasos.prep

import android.content.Context
import android.util.Log
import com.abhyasos.prep.BuildConfig
import java.io.ByteArrayOutputStream
import java.io.OutputStream
import java.io.OutputStreamWriter
import java.io.PrintWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

internal object CrashLog {
    private const val FILE_NAME = "last_crash.txt"
    private const val LEGACY_FILE_NAME = "crash.log"
    private const val MAX_LOG_BYTES = 15 * 1024
    @Volatile private var installed = false
    @Volatile private var noticeShown = false
    /** Phase 10.2: optional in-flight request ID for correlating crashes with server request logs. */
    @Volatile var requestId: String? = null

    private val RE_BEARER = Regex("""(?i)(Bearer\s+)[A-Za-z0-9._\-~+/=]+""")
    private val RE_FIRESTORE_URL = Regex("""https://firestore\.googleapis\.com/[^\s"']+""")
    private val RE_URL_QUERY = Regex("""(https?://[^\s?"']+)\?[^\s"']+""")
    private val RE_USERS_PATH = Regex("""(/users/)[^/\s?#"'&]+""")
    private val RE_JSON_UID = Regex("""(?i)("uid"\s*:\s*")[^"]+(")""")
    private val RE_QUERY_UID = Regex("""(?i)([?&]uid=)[^&\s"']+""")
    private val RE_EMAIL = Regex("""[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}""")

    internal fun redactSensitiveText(raw: String): String {
        if (raw.isEmpty()) return ""
        return raw
            .replace(RE_BEARER, "$1<redacted>")
            .replace(RE_FIRESTORE_URL, "https://firestore.googleapis.com/<redacted>")
            .replace(RE_URL_QUERY, "$1?<redacted>")
            .replace(RE_USERS_PATH, "$1<redacted>")
            .replace(RE_JSON_UID, "$1<redacted>$2")
            .replace(RE_QUERY_UID, "$1<redacted>")
            .replace(RE_EMAIL, "<redacted-email>")
    }

    @Synchronized
    fun install(context: Context) {
        if (installed) return
        installed = true
        val appContext = context.applicationContext
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            try {
                val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS Z", Locale.US).format(Date())
                val sw = java.io.StringWriter()
                PrintWriter(sw).use { pw ->
                    pw.appendLine("[$timestamp] Uncaught exception on thread ${thread.name}")
                    error.printStackTrace(pw)
                    pw.flush()
                }
                val rawStackText = sw.toString()
                val stackText = (if (BuildConfig.DEBUG) rawStackText else redactSensitiveText(rawStackText))
                    .take(MAX_LOG_BYTES)
                appContext.openFileOutput(FILE_NAME, Context.MODE_PRIVATE).use { file ->
                    val bounded = BoundedOutputStream(file, MAX_LOG_BYTES)
                    val writer = PrintWriter(OutputStreamWriter(bounded, Charsets.UTF_8))
                    writer.write(stackText)
                    writer.flush()
                }
                val versionName = runCatching {
                    @Suppress("DEPRECATION")
                    appContext.packageManager.getPackageInfo(appContext.packageName, 0).versionName ?: "unknown"
                }.getOrDefault("unknown")
                val rawMessage = error.message ?: error.javaClass.simpleName
                val safeMessage = (if (BuildConfig.DEBUG) rawMessage else redactSensitiveText(rawMessage)).take(400)
                val payload = org.json.JSONObject().apply {
                    put("message", safeMessage)
                    put("stackTrace", stackText.take(6000))
                    put("androidSdk", android.os.Build.VERSION.SDK_INT)
                    put("deviceModel", "${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}".trim().take(120))
                    put("appVersion", versionName.take(40))
                    put("timestampIso", SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).format(Date()))
                    put("source", "android_native")
                    if (requestId != null) put("requestId", requestId)
                }
                AppPreferences.savePendingNativeCrashJson(appContext, payload.toString())
            } catch (loggingError: Exception) {
                if (BuildConfig.DEBUG) {
                    Log.e("BSEBCrashLog", "Could not persist uncaught exception", loggingError)
                    Log.e("BSEBCrashLog", "Uncaught exception on ${thread.name}", error)
                } else {
                    Log.e("BSEBCrashLog", "Could not persist uncaught exception (${loggingError.javaClass.simpleName})")
                    Log.e("BSEBCrashLog", "Uncaught exception on ${thread.name} (${error.javaClass.simpleName})")
                }
            }

            if (previous != null) {
                previous.uncaughtException(thread, error)
            } else {
                Runtime.getRuntime().halt(10)
            }
        }
    }

    fun showPreviousCrashNotice(context: Context) {
        if (noticeShown) return
        val hasLog = AppPreferences.getPendingNativeCrashJson(context).isNotBlank() ||
            listOf(FILE_NAME, LEGACY_FILE_NAME).any { name ->
                runCatching { context.openFileInput(name).use { it.read() != -1 } }.getOrDefault(false)
            }
        if (hasLog) {
            noticeShown = true
        }
    }

    fun read(context: Context): String? =
        readFile(context, FILE_NAME) ?: readFile(context, LEGACY_FILE_NAME)

    fun clear(context: Context) {
        AppPreferences.clearPendingNativeCrashJson(context)
        runCatching {
            context.deleteFile(FILE_NAME)
            context.deleteFile(LEGACY_FILE_NAME)
        }
            .onFailure {
                if (BuildConfig.DEBUG) {
                    Log.w("BSEBCrashLog", "Could not clear previous crash report", it)
                } else {
                    Log.w("BSEBCrashLog", "Could not clear previous crash report (${it.javaClass.simpleName})")
                }
            }
    }

    private fun readFile(context: Context, name: String): String? =
        runCatching {
            context.openFileInput(name).use { input ->
                val buffer = ByteArray(2048)
                val output = ByteArrayOutputStream(MAX_LOG_BYTES)
                var remaining = MAX_LOG_BYTES
                while (remaining > 0) {
                    val read = input.read(buffer, 0, minOf(buffer.size, remaining))
                    if (read == -1) break
                    output.write(buffer, 0, read)
                    remaining -= read
                }
                String(output.toByteArray(), Charsets.UTF_8)
            }
        }.getOrNull()

    private class BoundedOutputStream(
        private val destination: OutputStream,
        private val limit: Int
    ) : OutputStream() {
        private var written = 0

        override fun write(value: Int) {
            if (written < limit) {
                destination.write(value)
                written++
            }
        }

        override fun write(buffer: ByteArray, offset: Int, length: Int) {
            val remaining = (limit - written).coerceAtLeast(0)
            val accepted = length.coerceAtMost(remaining)
            if (accepted > 0) {
                destination.write(buffer, offset, accepted)
                written += accepted
            }
        }

        override fun flush() = destination.flush()
    }
}
