package com.bseb.revisionnotes

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Class-bundle downloads stored in app-private data (filesDir/class_bundles).
 * Replaces the B3 CacheStorage download path: WebView cache can be evicted
 * by the OS, filesDir cannot. Portal JS reads packs back through the
 * AndroidBridge (readClassBundleText) ahead of any network fetch.
 * See docs/CLASS-BUNDLE-DESIGN.md (B3 storage model).
 */
object ClassBundleManager {

    private const val BUNDLES_DIR_NAME = "class_bundles"
    private const val RECORD_FILE = ".hashes.json"
    private const val MAX_FILE_BYTES = 32L * 1024L * 1024L
    private const val ALLOWED_HOST = "abhyasos.dpdns.org"
    private val cancelledFlag = AtomicBoolean(false)

    private fun rootsDir(context: Context): File = File(context.filesDir, BUNDLES_DIR_NAME)

    private fun safeBundleId(bundleId: String): String? {
        val id = bundleId.trim()
        return if (id.matches(Regex("^[a-z0-9-]+$"))) id else null
    }

    private fun bundleDir(context: Context, bundleId: String): File? {
        val id = safeBundleId(bundleId) ?: return null
        return File(rootsDir(context), id)
    }

    private fun isSafeRelativePath(path: String): Boolean {
        if (path.isBlank() || path.startsWith("/") || path.contains("\\") || path.contains("..")) return false
        if (!path.lowercase().endsWith(".json")) return false
        return path.matches(Regex("^[A-Za-z0-9_./-]+$"))
    }

    private fun safeResolveFile(baseDir: File, relativePath: String): File? {
        if (!isSafeRelativePath(relativePath)) return null
        return try {
            val canonicalBase = baseDir.canonicalFile
            val target = File(canonicalBase, relativePath).canonicalFile
            if (target.path.startsWith(canonicalBase.path + File.separator)) target else null
        } catch (_: Exception) {
            null
        }
    }

    private fun loadRecord(dir: File): JSONObject {
        return try {
            val f = File(dir, RECORD_FILE)
            if (f.isFile && f.length() > 0) JSONObject(f.readText(Charsets.UTF_8)) else JSONObject()
        } catch (_: Exception) {
            JSONObject()
        }
    }

    private fun saveRecord(dir: File, hashes: JSONObject, version: String, downloadedAt: Long) {
        try {
            dir.mkdirs()
            val rec = JSONObject()
            rec.put("hashes", hashes)
            rec.put("version", version)
            rec.put("downloadedAt", downloadedAt)
            File(dir, RECORD_FILE).writeText(rec.toString(), Charsets.UTF_8)
        } catch (_: Exception) {
            // Record persistence is best-effort; files themselves remain the truth.
        }
    }

    fun readBundleText(context: Context, bundleId: String, relativePath: String): String? {
        val dir = bundleDir(context, bundleId) ?: return null
        val file = safeResolveFile(dir, relativePath) ?: return null
        if (!file.isFile || !file.canRead() || file.length() == 0L) return null
        return try {
            val text = file.readText(Charsets.UTF_8)
            val trimmed = text.trim()
            val valid = (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
                (trimmed.startsWith("[") && trimmed.endsWith("]"))
            if (valid) text else null
        } catch (_: Exception) {
            null
        }
    }

    fun recordJson(context: Context, bundleId: String): String {
        val dir = bundleDir(context, bundleId) ?: return ""
        val rec = loadRecord(dir)
        return if (rec.length() > 0) rec.toString() else ""
    }

    fun deleteBundle(context: Context, bundleId: String): Boolean {
        val dir = bundleDir(context, bundleId) ?: return false
        return try {
            dir.deleteRecursively()
        } catch (_: Exception) {
            false
        }
    }

    fun cancelDownload() {
        cancelledFlag.set(true)
    }

    private fun computeFileSha256(file: File): String {
        return try {
            val digest = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buf = ByteArray(16 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    digest.update(buf, 0, n)
                }
            }
            digest.digest().joinToString("") { "%02x".format(it) }
        } catch (_: Exception) {
            ""
        }
    }

    private fun openHttpsConn(startUrl: String): HttpURLConnection {
        var currentUrl = startUrl
        var redirects = 0
        while (redirects < 5) {
            val url = URL(currentUrl)
            require(url.protocol.equals("https", ignoreCase = true)) { "HTTPS required" }
            require(url.host.equals(ALLOWED_HOST, ignoreCase = true)) { "Unapproved host: ${url.host}" }
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10000
                readTimeout = 30000
                instanceFollowRedirects = false
                setRequestProperty("User-Agent", "BSEB-Notes-Studio-Android-Bundles")
                setRequestProperty("Accept", "application/json")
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
        throw IllegalStateException("Too many redirects")
    }

    private fun downloadVerified(base: String, rel: String, target: File, expectedSha: String): Boolean {
        val tmp = File(target.parentFile, target.name + ".part-download")
        var conn: HttpURLConnection? = null
        return try {
            target.parentFile?.mkdirs()
            conn = openHttpsConn("$base/$rel")
            val code = conn.responseCode
            if (code !in 200..299) throw IllegalStateException("HTTP $code")
            val digest = MessageDigest.getInstance("SHA-256")
            var total = 0L
            BufferedInputStream(conn.inputStream).use { input ->
                FileOutputStream(tmp).use { output ->
                    val buf = ByteArray(16 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n <= 0) break
                        total += n
                        if (total > MAX_FILE_BYTES) throw IllegalStateException("Asset exceeds maximum allowed size")
                        digest.update(buf, 0, n)
                        output.write(buf, 0, n)
                    }
                    output.flush()
                }
            }
            val sha = digest.digest().joinToString("") { "%02x".format(it) }
            if (expectedSha.length == 64 && !sha.equals(expectedSha, ignoreCase = true)) {
                tmp.delete()
                return false
            }
            if (target.exists()) target.delete()
            val moved = tmp.renameTo(target)
            if (!moved) {
                tmp.copyTo(target, overwrite = true)
                tmp.delete()
            }
            true
        } catch (_: Exception) {
            try { tmp.delete() } catch (_: Exception) {}
            false
        } finally {
            conn?.disconnect()
        }
    }

    @Synchronized
    fun downloadBundle(
        context: Context,
        bundleId: String,
        baseUrl: String,
        catalogVersion: String,
        filesJson: String,
        onProgress: (done: Int, total: Int, bytesDone: Long, failed: Int, path: String) -> Unit
    ): JSONObject {
        val result = JSONObject()
        cancelledFlag.set(false)
        val dir = bundleDir(context, bundleId)
        val filesArr = try {
            JSONArray(filesJson)
        } catch (_: Exception) {
            JSONArray()
        }
        val total = filesArr.length()
        if (dir == null) {
            result.put("bundleId", bundleId)
            result.put("ok", false)
            result.put("failed", 1)
            result.put("cancelled", false)
            result.put("done", 0)
            result.put("total", total)
            return result
        }
        val base = baseUrl.trim().trimEnd('/')
        val baseValid = try {
            val u = URL(base)
            u.protocol.equals("https", ignoreCase = true) && u.host.equals(ALLOWED_HOST, ignoreCase = true)
        } catch (_: Exception) {
            false
        }
        dir.mkdirs()
        val record = loadRecord(dir)
        val hashes = record.optJSONObject("hashes") ?: JSONObject()
        var done = 0
        var failed = 0
        var bytesDone = 0L
        for (i in 0 until total) {
            if (cancelledFlag.get()) break
            val entry = filesArr.optJSONObject(i)
            val rel = entry?.optString("path")?.trim().orEmpty()
            val expectedSha = entry?.optString("sha256")?.trim()?.lowercase().orEmpty()
            val expectedBytes = entry?.optLong("bytes", 0L) ?: 0L
            val target = if (rel.isNotBlank()) safeResolveFile(dir, rel) else null
            var fileOk = false
            if (target == null || !baseValid) {
                failed++
            } else {
                val existingSha = if (target.isFile && expectedSha.length == 64) computeFileSha256(target) else ""
                if (existingSha.isNotBlank() && existingSha.equals(expectedSha, ignoreCase = true)) {
                    fileOk = true
                } else if (downloadVerified(base, rel, target, expectedSha)) {
                    fileOk = true
                    hashes.put(rel, expectedSha.ifBlank { computeFileSha256(target) })
                } else {
                    failed++
                }
                if (fileOk) {
                    bytesDone += if (expectedBytes > 0) expectedBytes else target.length()
                    saveRecord(dir, hashes, record.optString("version"), record.optLong("downloadedAt", 0L))
                }
            }
            done++
            onProgress(done, total, bytesDone, failed, rel)
        }
        val cancelled = cancelledFlag.get()
        val complete = !cancelled && failed == 0 && total > 0 && done >= total
        if (complete) {
            saveRecord(dir, hashes, catalogVersion, System.currentTimeMillis())
        }
        result.put("bundleId", bundleId)
        result.put("ok", complete)
        result.put("failed", failed)
        result.put("cancelled", cancelled)
        result.put("done", done)
        result.put("total", total)
        return result
    }
}
