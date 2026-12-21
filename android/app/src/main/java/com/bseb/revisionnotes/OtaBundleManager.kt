package com.bseb.revisionnotes

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.BufferedReader
import java.io.File
import java.io.FileOutputStream
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyFactory
import java.security.MessageDigest
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import android.util.Base64
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

data class OtaSyncResult(
    val status: Status,
    val message: String,
    val bundleVersion: String,
    val updatedFileCount: Int = 0
) {
    enum class Status {
        UP_TO_DATE,
        UPDATED,
        FAILED
    }
}

/**
 * Silent in-app Over-The-Air (OTA) updater for JSON notes, PYQs, model papers,
 * and exam_portal.html web UI hosted in the official GitHub repository.
 *
 * Security & integrity invariants:
 * - Strictly HTTPS with host allowlist (raw.githubusercontent.com / github.com).
 * - Relative path sanitization & canonical directory confinement (prevents path traversal).
 * - SHA-256 verification and JSON/HTML syntax checks in staging before atomic swap.
 * - Falls back seamlessly to bundled Android APK assets on any error.
 */
object OtaBundleManager {

    private const val REPO_OWNER = "tanveer97082"
    private const val REPO_NAME = "AbhyasOs"
    private const val REPO_BRANCH = "main"
    private const val MANIFEST_URL =
        "https://raw.githubusercontent.com/$REPO_OWNER/$REPO_NAME/$REPO_BRANCH/ota_manifest.json"
    private const val RAW_BASE_URL =
        "https://raw.githubusercontent.com/$REPO_OWNER/$REPO_NAME/$REPO_BRANCH/"

    private val ALLOWED_HOSTS = setOf(
        "raw.githubusercontent.com",
        "github.com",
        "objects.githubusercontent.com"
    )
    private val ALLOWED_EXTENSIONS = setOf(".json", ".html", ".js", ".css", ".woff2", ".ttf")
    private const val MAX_FILE_BYTES = 15L * 1024L * 1024L // 15 MB hard cap per OTA asset
    private const val MAX_MANIFEST_ENTRIES = 2500
    // Base64-encoded X.509 SPKI EC (P-256) public key for verifying signed ota_manifest.json.
    // Non-blank: unsigned or invalidly signed manifests are rejected by verifyManifestSignature().
    private const val OTA_MANIFEST_PUBLIC_KEY_B64 =
        "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEScFAcR2MeWCPndk539d2qbmkYzcEXlctnSaclBClhM6UYuL6YuBA7H4HrkFJEPHnEiruEYdP341bC764iMlV8w=="
    private const val BUNDLE_DIR_NAME = "ota_bundle"
    private const val LEGACY_ACTIVE_DIR_NAME = "ota_active"
    private const val STAGING_DIR_NAME = "ota_staging"
    private const val LOCAL_HASHES_FILE = ".ota_hashes.json"

    // B4 switch-off (2026-12-21): GitHub-raw OTA sync disabled; content updates
    // now flow via Cloudflare class bundles (portal Offline Library, B3).
    // Read-fallback (readTextFromOtaOrAssets / hasLocalNotesData) stays intact
    // this release so existing OTA users keep their downloaded data.
    // B5 will delete this manager entirely. Rollback: set back to true.
    private const val OTA_SYNC_ENABLED = false

    private fun bundleDir(context: Context): File = File(context.filesDir, BUNDLE_DIR_NAME)
    private fun legacyActiveDir(context: Context): File = File(context.filesDir, LEGACY_ACTIVE_DIR_NAME)
    private fun stagingDir(context: Context): File = File(context.filesDir, STAGING_DIR_NAME)

    fun getInstalledBundleVersion(context: Context): String {
        val ver = AppPreferences.getOtaBundleVersion(context)
        return ver.ifBlank { "Bundled (Offline APK)" }
    }

    fun hasLocalNotesData(context: Context): Boolean {
        val otaIndex = safeResolveFile(bundleDir(context), "notes_data/subjects_index.json")
        if (otaIndex != null && otaIndex.isFile && otaIndex.length() > 64) return true
        return try {
            context.assets.open("notes_data/subjects_index.json").use { true }
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Wipes any OTA bundle downloaded by an older APK build when a newer APK
     * (higher [BuildConfig.VERSION_CODE]) is installed, so the fresh install
     * always loads its own bundled assets instead of a stale OTA cache.
     * filesDir survives APK reinstalls, so without this the previous build's
     * ota_bundle/ would keep shadowing the new APK's bundled portal/ assets
     * (and the OTA sync would short-circuit as UP_TO_DATE on version match).
     * Returns true when an existing bundle was actually discarded.
     */
    fun clearStaleOtaBundleOnApkUpgrade(context: Context): Boolean {
        val currentVersionCode = BuildConfig.VERSION_CODE
        val savedVersionCode = AppPreferences.getSavedApkVersionCode(context)
        AppPreferences.setSavedApkVersionCode(context, currentVersionCode)
        val isUpgrade = savedVersionCode > 0 && currentVersionCode > savedVersionCode
        // First run of a build that carries version tracking (saved == 0): an
        // on-disk bundle can only have come from an older, untracked APK, so
        // treat its presence as stale too. A fresh install has no bundle and
        // this is a no-op.
        val hasStaleBundle = bundleDir(context).exists() ||
            legacyActiveDir(context).exists() ||
            stagingDir(context).exists() ||
            AppPreferences.getOtaBundleVersion(context).isNotBlank()
        if (!isUpgrade && !(savedVersionCode == 0 && hasStaleBundle)) return false
        if (!hasStaleBundle) return false
        try {
            bundleDir(context).deleteRecursively()
            legacyActiveDir(context).deleteRecursively()
            stagingDir(context).deleteRecursively()
        } catch (_: Exception) {
            // Fall through: still reset the recorded OTA version below.
        }
        AppPreferences.setOtaBundleVersion(context, "")
        return true
    }

    /**
     * Resolves exam_portal.html. B4 (2026-12-21): portal-OTA shadow band —
     * always serves the APK-bundled asset so a stale OTA copy can never shadow
     * the shipped UI. A cache-busting version query (APK versionCode +
     * installed OTA bundle version string, retained for cache diversity) is
     * appended so WebView never serves a previous build's HTML from cache.
     * Notes OTA read-fallback (readTextFromOtaOrAssets) is unaffected.
     */
    fun resolveExamPortalUrl(context: Context, mode: String): String {
        val safeMode = when (mode) {
            "tests" -> "tests"
            "revision" -> "revision"
            "notices" -> "notices"
            else -> "dashboard"
        }
        val installedOtaVersion = AppPreferences.getOtaBundleVersion(context)
            .replace(Regex("[^A-Za-z0-9._-]"), "_")
            .ifBlank { "bundled" }
        val cacheBust = "v=${BuildConfig.VERSION_CODE}.$installedOtaVersion"
        return "file:///android_asset/exam_portal.html?mode=$safeMode&$cacheBust"
    }

    /**
     * Reads a text asset from the verified OTA bundle directory first,
     * transparently falling back to APK assets if not overridden or unreadable.
     */
    fun readTextFromOtaOrAssets(context: Context, relativePath: String): String {
        val otaFile = safeResolveFile(bundleDir(context), relativePath)
        if (otaFile != null && otaFile.isFile && otaFile.canRead() && otaFile.length() > 0) {
            try {
                val text = otaFile.readText(Charsets.UTF_8)
                val trimmed = text.trim()
                val valid = if (relativePath.endsWith(".json", ignoreCase = true)) {
                    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
                        (trimmed.startsWith("[") && trimmed.endsWith("]"))
                } else {
                    trimmed.isNotEmpty()
                }
                if (valid) return text
            } catch (_: Exception) {
                // Fall back to bundled APK asset below
            }
        }
        context.assets.open(relativePath).use { stream ->
            BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { reader ->
                return reader.readText()
            }
        }
    }

    fun clearOtaBundle(context: Context) {
        try {
            bundleDir(context).deleteRecursively()
            legacyActiveDir(context).deleteRecursively()
            stagingDir(context).deleteRecursively()
            AppPreferences.setOtaBundleVersion(context, "")
        } catch (_: Exception) {
            // Ignore cleanup failure
        }
    }

    /**
     * Synchronizes changed OTA content files from GitHub raw manifest into staging,
     * verifies SHA-256 and JSON/HTML validity, and atomically promotes them into ota_bundle.
     */
    @Synchronized
    fun checkAndSyncOtaBundle(
        context: Context,
        forceRefresh: Boolean = false,
        onProgress: ((done: Int, total: Int, currentFile: String) -> Unit)? = null
    ): OtaSyncResult {
        if (!OTA_SYNC_ENABLED) {
            return OtaSyncResult(
                status = OtaSyncResult.Status.UP_TO_DATE,
                message = "Content updates now arrive via Offline Library class bundles.",
                bundleVersion = AppPreferences.getOtaBundleVersion(context).ifBlank { "Bundled" }
            )
        }
        val installedVer = AppPreferences.getOtaBundleVersion(context)
        return try {
            onProgress?.invoke(0, 1, "Checking ota_manifest.json...")
            val manifestText = fetchTextHttps(MANIFEST_URL)
            val manifest = JSONObject(manifestText)
            val remoteVersion = manifest.optString("bundleVersion").trim()
            manifest.optJSONObject("updateRouter")?.let { routerObj ->
                AppPreferences.setUpdateRouterJson(context, routerObj.toString())
            }
            val filesArr = manifest.optJSONArray("files")
                ?: return OtaSyncResult(
                    status = OtaSyncResult.Status.FAILED,
                    message = "Remote OTA manifest is missing file list.",
                    bundleVersion = installedVer.ifBlank { "Bundled" }
                )

            if (remoteVersion.isBlank()) {
                return OtaSyncResult(
                    status = OtaSyncResult.Status.FAILED,
                    message = "Remote OTA manifest version is invalid.",
                    bundleVersion = installedVer.ifBlank { "Bundled" }
                )
            }

            val totalEntries = filesArr.length()
            if (totalEntries > MAX_MANIFEST_ENTRIES) {
                return OtaSyncResult(
                    status = OtaSyncResult.Status.FAILED,
                    message = "Remote OTA manifest exceeds maximum file entry limit ($MAX_MANIFEST_ENTRIES).",
                    bundleVersion = installedVer.ifBlank { "Bundled" }
                )
            }
            if (!verifyManifestSignature(manifest, remoteVersion, filesArr)) {
                return OtaSyncResult(
                    status = OtaSyncResult.Status.FAILED,
                    message = "Remote OTA manifest signature verification failed.",
                    bundleVersion = installedVer.ifBlank { "Bundled" }
                )
            }
            val bDir = bundleDir(context)
            val localHashes = loadLocalHashes(bDir)
            // Manual refresh (forceRefresh) must never short-circuit on version alone: the
            // per-file loop below re-verifies every on-disk SHA-256 and re-downloads any
            // missing/corrupted reading material even when the bundle version is unchanged.
            // Version+hash-count alone can false-positive if a bundle file was
            // deleted/corrupted locally — also require every manifest file to exist.
            val allLocalFilesPresent = (0 until totalEntries).all { idx ->
                val entry = filesArr.optJSONObject(idx) ?: return@all false
                val relPath = entry.optString("path").trim()
                val expectedSha = entry.optString("sha256").trim().lowercase()
                safeResolveFile(bDir, relPath)?.isFile == true ||
                    bundledAssetMatchesSha256(context, relPath, expectedSha)
            }
            if (!forceRefresh && installedVer == remoteVersion && localHashes.length() >= totalEntries && totalEntries > 0 && allLocalFilesPresent) {
                AppPreferences.setOtaLastSyncedMs(context, System.currentTimeMillis())
                onProgress?.invoke(totalEntries, totalEntries, "Verified up to date")
                return OtaSyncResult(
                    status = OtaSyncResult.Status.UP_TO_DATE,
                    message = "Notes & UI are already up to date (v$remoteVersion).",
                    bundleVersion = remoteVersion
                )
            }

            // Prepare clean staging directory
            val sDir = stagingDir(context)
            if (sDir.exists()) sDir.deleteRecursively()
            sDir.mkdirs()

            val nextHashesMap = ConcurrentHashMap<String, String>()
            val downloadedRelPaths = java.util.Collections.synchronizedList(mutableListOf<String>())
            val completedCount = AtomicInteger(0)

            data class DownloadTask(val relPath: String, val sourcePath: String, val expectedSha: String, val stagedFile: File)
            val pendingDownloads = mutableListOf<DownloadTask>()

            for (i in 0 until totalEntries) {
                val entry = filesArr.optJSONObject(i) ?: continue
                val relPath = entry.optString("path").trim()
                val sourcePath = entry.optString("sourcePath", "android/app/src/main/assets/$relPath").trim()
                val expectedSha = entry.optString("sha256").trim().lowercase()

                if (!isSafeRelativePath(relPath) || !isSafeRelativePath(sourcePath) || !expectedSha.matches(Regex("^[0-9a-f]{64}$"))) {
                    sDir.deleteRecursively()
                    return OtaSyncResult(
                        status = OtaSyncResult.Status.FAILED,
                        message = "Rejected unsafe or malformed manifest entry.",
                        bundleVersion = installedVer.ifBlank { "Bundled" }
                    )
                }

                // Skip re-downloading if local OTA file OR bundled APK asset already matches expectedSha
                val existingLocal = safeResolveFile(bDir, relPath)
                if (existingLocal != null && existingLocal.isFile &&
                    localHashes.optString(relPath).equals(expectedSha, ignoreCase = true) &&
                    computeFileSha256(existingLocal).equals(expectedSha, ignoreCase = true)
                ) {
                    nextHashesMap[relPath] = expectedSha
                    val done = completedCount.incrementAndGet()
                    onProgress?.invoke(done, totalEntries, "Verified $relPath")
                    continue
                }
                if (!forceRefresh && bundledAssetMatchesSha256(context, relPath, expectedSha)) {
                    nextHashesMap[relPath] = expectedSha
                    val done = completedCount.incrementAndGet()
                    onProgress?.invoke(done, totalEntries, "Bundled $relPath")
                    continue
                }

                val stagedFile = safeResolveFile(sDir, relPath)
                    ?: run {
                        sDir.deleteRecursively()
                        return OtaSyncResult(
                            status = OtaSyncResult.Status.FAILED,
                            message = "Blocked invalid staging path.",
                            bundleVersion = installedVer.ifBlank { "Bundled" }
                        )
                    }

                stagedFile.parentFile?.mkdirs()
                pendingDownloads.add(DownloadTask(relPath, sourcePath, expectedSha, stagedFile))
            }

            if (pendingDownloads.isNotEmpty()) {
                val pool = Executors.newFixedThreadPool(6)
                try {
                    val futures = pendingDownloads.map { task ->
                        pool.submit(Callable<String?> {
                            val downloadUrl = RAW_BASE_URL + task.sourcePath.trimStart('/')
                            val computedSha = downloadFileVerified(downloadUrl, task.stagedFile)
                            if (!computedSha.equals(task.expectedSha, ignoreCase = true)) {
                                return@Callable "Integrity verification failed for ${task.relPath}. Kept existing bundle."
                            }
                            if (!validateStagedContent(task.relPath, task.stagedFile)) {
                                return@Callable "Syntax verification failed for ${task.relPath}. Kept existing bundle."
                            }
                            nextHashesMap[task.relPath] = task.expectedSha
                            downloadedRelPaths.add(task.relPath)
                            val done = completedCount.incrementAndGet()
                            onProgress?.invoke(done, totalEntries, "Synced ${task.relPath}")
                            null
                        })
                    }
                    for (f in futures) {
                        val errMsg = f.get()
                        if (errMsg != null) {
                            sDir.deleteRecursively()
                            return OtaSyncResult(
                                status = OtaSyncResult.Status.FAILED,
                                message = errMsg,
                                bundleVersion = installedVer.ifBlank { "Bundled" }
                            )
                        }
                    }
                } finally {
                    pool.shutdownNow()
                }
            }

            val nextHashes = JSONObject()
            nextHashesMap.forEach { (k, v) -> nextHashes.put(k, v) }

            // Promote all staged files into live ota_bundle directory
            if (!bDir.exists()) bDir.mkdirs()
            for (relPath in downloadedRelPaths) {
                val src = safeResolveFile(sDir, relPath) ?: continue
                val dst = safeResolveFile(bDir, relPath) ?: continue
                dst.parentFile?.mkdirs()
                val tmpDst = File(dst.parentFile, "${dst.name}.tmp")
                src.copyTo(tmpDst, overwrite = true)
                if (dst.exists()) dst.delete()
                if (!tmpDst.renameTo(dst)) {
                    tmpDst.copyTo(dst, overwrite = true)
                    tmpDst.delete()
                }
            }
            // Delete any on-device OTA files that disappeared from the manifest
            pruneRemovedBundleFiles(bDir, nextHashesMap.keys)

            saveLocalHashes(bDir, nextHashes)
            sDir.deleteRecursively()

            AppPreferences.setOtaBundleVersion(context, remoteVersion)
            AppPreferences.setOtaLastSyncedMs(context, System.currentTimeMillis())

            val msg = if (downloadedRelPaths.isEmpty()) {
                "Notes & UI verified up to date (v$remoteVersion)."
            } else {
                "Updated ${downloadedRelPaths.size} study asset(s) silently (v$remoteVersion)."
            }
            OtaSyncResult(
                status = if (downloadedRelPaths.isEmpty()) OtaSyncResult.Status.UP_TO_DATE else OtaSyncResult.Status.UPDATED,
                message = msg,
                bundleVersion = remoteVersion,
                updatedFileCount = downloadedRelPaths.size
            )
        } catch (ex: Exception) {
            stagingDir(context).deleteRecursively()
            OtaSyncResult(
                status = OtaSyncResult.Status.FAILED,
                message = "Could not sync OTA bundle: ${ex.message ?: "Network error"}",
                bundleVersion = installedVer.ifBlank { "Bundled" }
            )
        }
    }

    private fun isSafeRelativePath(path: String): Boolean {
        if (path.isBlank() || path.startsWith("/") || path.contains("\\") || path.contains("..")) {
            return false
        }
        val lower = path.lowercase()
        if (ALLOWED_EXTENSIONS.none { lower.endsWith(it) }) return false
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

    private fun validateHttpsHost(urlStr: String): URL {
        val url = URL(urlStr)
        require(url.protocol.equals("https", ignoreCase = true)) { "HTTPS required" }
        require(url.host.lowercase() in ALLOWED_HOSTS) { "Unapproved download host: ${url.host}" }
        return url
    }

    private fun openFollowingHttpsRedirects(
        startUrl: String,
        headers: Map<String, String>,
        connectTimeoutMs: Int,
        readTimeoutMs: Int
    ): HttpURLConnection {
        var currentUrl = startUrl
        var redirects = 0
        while (redirects < 5) {
            val url = validateHttpsHost(currentUrl)
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                instanceFollowRedirects = false
                headers.forEach { (k, v) -> setRequestProperty(k, v) }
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
        throw IllegalStateException("Too many redirects while fetching OTA bundle")
    }

    private fun fetchTextHttps(urlStr: String): String {
        val conn = openFollowingHttpsRedirects(
            startUrl = urlStr,
            headers = mapOf(
                "User-Agent" to "BSEB-Notes-Studio-Android-OTA",
                "Accept" to "application/json"
            ),
            connectTimeoutMs = 9000,
            readTimeoutMs = 12000
        )
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw IllegalStateException("HTTP $code")
            validateHttpsHost(conn.url.toString())
            BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { reader ->
                val sb = StringBuilder()
                val buf = CharArray(4096)
                var totalChars = 0
                while (true) {
                    val n = reader.read(buf)
                    if (n <= 0) break
                    totalChars += n
                    if (totalChars > 2_000_000) throw IllegalStateException("OTA manifest exceeds 2 MB limit")
                    sb.append(buf, 0, n)
                }
                return sb.toString()
            }
        } finally {
            conn.disconnect()
        }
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

    private fun bundledAssetMatchesSha256(context: Context, relPath: String, expectedSha: String): Boolean {
        if (expectedSha.length != 64 || !isSafeRelativePath(relPath)) return false
        return try {
            val digest = MessageDigest.getInstance("SHA-256")
            context.assets.open(relPath).use { input ->
                val buf = ByteArray(16 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    digest.update(buf, 0, n)
                }
            }
            digest.digest().joinToString("") { "%02x".format(it) }.equals(expectedSha, ignoreCase = true)
        } catch (_: Exception) {
            false
        }
    }

    private fun downloadFileVerified(urlStr: String, targetFile: File): String {
        val conn = openFollowingHttpsRedirects(
            startUrl = urlStr,
            headers = mapOf("User-Agent" to "BSEB-Notes-Studio-Android-OTA"),
            connectTimeoutMs = 10000,
            readTimeoutMs = 20000
        )
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw IllegalStateException("HTTP $code")
            validateHttpsHost(conn.url.toString())
            val digest = MessageDigest.getInstance("SHA-256")
            var total = 0L
            BufferedInputStream(conn.inputStream).use { input ->
                FileOutputStream(targetFile).use { output ->
                    val buf = ByteArray(16 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n <= 0) break
                        total += n
                        if (total > MAX_FILE_BYTES) {
                            throw IllegalStateException("Asset exceeds maximum allowed size")
                        }
                        digest.update(buf, 0, n)
                        output.write(buf, 0, n)
                    }
                    output.flush()
                }
            }
            return digest.digest().joinToString("") { "%02x".format(it) }
        } finally {
            conn.disconnect()
        }
    }

    private fun validateStagedContent(relPath: String, file: File): Boolean {
        return try {
            val lower = relPath.lowercase()
            if (lower.endsWith(".woff2") || lower.endsWith(".ttf")) {
                return file.isFile && file.length() > 64L
            }
            val text = file.readText(Charsets.UTF_8).trim()
            if (text.isEmpty()) return false
            when {
                lower.endsWith(".json") -> {
                    if (text.startsWith("[")) JSONArray(text) else JSONObject(text)
                    true
                }
                lower.endsWith(".html") -> {
                    text.length > 512 && (text.contains("<html", ignoreCase = true) || text.contains("<!doctype html", ignoreCase = true))
                }
                lower.endsWith(".js") || lower.endsWith(".css") -> true
                else -> false
            }
        } catch (_: Exception) {
            false
        }
    }

    internal fun buildCanonicalSignaturePayload(remoteVersion: String, filesArr: JSONArray): String {
        val entries = ArrayList<Pair<String, String>>(filesArr.length())
        for (i in 0 until filesArr.length()) {
            val obj = filesArr.optJSONObject(i) ?: continue
            val p = obj.optString("path").trim()
            val sha = obj.optString("sha256").trim().lowercase()
            entries.add(p to sha)
        }
        entries.sortBy { it.first }
        return buildString {
            append("v1|")
            append(remoteVersion)
            append('|')
            append(filesArr.length())
            append('|')
            entries.forEachIndexed { idx, (p, sha) ->
                if (idx > 0) append('\n')
                append(p).append(':').append(sha)
            }
        }
    }

    internal fun verifyManifestSignature(
        manifest: JSONObject,
        remoteVersion: String,
        filesArr: JSONArray,
        overridePublicKeyB64: String? = null,
    ): Boolean {
        val pubB64 = (overridePublicKeyB64 ?: OTA_MANIFEST_PUBLIC_KEY_B64).trim()
        if (pubB64.isBlank()) return true
        val sigB64 = manifest.optString("signature").trim()
        val sigAlg = manifest.optString("signatureAlg").trim()
        if (sigB64.isBlank() || sigAlg != "SHA256withECDSA") return false
        return try {
            val payload = buildCanonicalSignaturePayload(remoteVersion, filesArr)
            val keyBytes = Base64.decode(pubB64, Base64.DEFAULT)
            val pubKey = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(keyBytes))
            val sigBytes = Base64.decode(sigB64, Base64.DEFAULT)
            val verifier = Signature.getInstance("SHA256withECDSA")
            verifier.initVerify(pubKey)
            verifier.update(payload.toByteArray(Charsets.UTF_8))
            verifier.verify(sigBytes)
        } catch (_: Exception) {
            false
        }
    }

    private fun pruneRemovedBundleFiles(bDir: File, activeRelPaths: Set<String>) {
        if (!bDir.exists()) return
        val canonicalBase = try {
            bDir.canonicalFile
        } catch (_: Exception) {
            return
        }
        val prefix = canonicalBase.path + File.separator
        bDir.walkBottomUp().forEach { file ->
            if (file == bDir) return@forEach
            if (file.isFile) {
                if (file.name == LOCAL_HASHES_FILE) return@forEach
                val rel = try {
                    val cPath = file.canonicalPath
                    if (!cPath.startsWith(prefix)) return@forEach
                    cPath.substring(prefix.length).replace(File.separatorChar, '/')
                } catch (_: Exception) {
                    return@forEach
                }
                if (rel !in activeRelPaths) {
                    file.delete()
                }
            } else if (file.isDirectory) {
                if (file.listFiles()?.isEmpty() == true) {
                    file.delete()
                }
            }
        }
    }

    private fun loadLocalHashes(bDir: File): JSONObject {
        return try {
            val f = File(bDir, LOCAL_HASHES_FILE)
            if (f.isFile) JSONObject(f.readText(Charsets.UTF_8)) else JSONObject()
        } catch (_: Exception) {
            JSONObject()
        }
    }

    private fun saveLocalHashes(bDir: File, hashes: JSONObject) {
        val f = File(bDir, LOCAL_HASHES_FILE)
        f.writeText(hashes.toString(), Charsets.UTF_8)
    }
}
