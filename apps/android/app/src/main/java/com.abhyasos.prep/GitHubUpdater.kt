package com.abhyasos.prep

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import androidx.activity.result.ActivityResultLauncher
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.BufferedReader
import java.io.File
import java.io.FileOutputStream
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.Locale
import java.util.zip.ZipFile

internal enum class InstalledApkVariant {
    UNIVERSAL,
    ARM64_V8A,
    ARMEABI_V7A,
    UNKNOWN
}

data class GitHubReleaseInfo(
    val tagName: String,
    val releaseName: String,
    val releaseNotes: String,
    val htmlUrl: String,
    val publishedAt: String,
    val apkName: String,
    val apkDownloadUrl: String,
    val apkSizeBytes: Long,
    val apkSha256: String = ""
)

sealed class UpdateCheckResult {
    data class UpdateAvailable(val release: GitHubReleaseInfo) : UpdateCheckResult()
    data class UpToDate(val currentVersion: String, val latestTag: String) : UpdateCheckResult()
    data class NoApkInRelease(val latestTag: String, val htmlUrl: String) : UpdateCheckResult()
    data class Error(val message: String) : UpdateCheckResult()
}

sealed class ApkInstallResult {
    data object InstallerLaunched : ApkInstallResult()
    data class NeedsUnknownSourcesPermission(val settingsIntent: Intent) : ApkInstallResult()
    data class Error(val message: String) : ApkInstallResult()
}

/**
 * Self-updating GitHub Releases APK updater for BSEB Notes Studio.
 * Supports both throttled non-blocking startup notifications and manual checks
 * inside SettingsActivity, streaming the .apk in-app and invoking Android's
 * native package installer via FileProvider without opening an external browser.
 */
object GitHubUpdater {

    private const val GITHUB_REPO = "tanveer97082/AbhyasOs"
    private const val LATEST_RELEASE_API =
        "https://api.github.com/repos/$GITHUB_REPO/releases/latest"
    private const val STARTUP_CHECK_INTERVAL_MS = 6L * 60L * 60L * 1000L // 6 hours
    private const val MAX_API_RESPONSE_CHARS = 1_000_000
    private const val MAX_APK_BYTES = 200L * 1024L * 1024L
    private val ALLOWED_APK_HOSTS = setOf(
        "api.github.com",
        "github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
        "github-releases.githubusercontent.com",
        "codeload.github.com",
        "raw.githubusercontent.com"
    )

    internal fun isAllowedGitHubUrl(rawUrl: String): Boolean {
        return try {
            val u = URL(rawUrl)
            if (!u.protocol.equals("https", ignoreCase = true)) return false
            val host = u.host.lowercase(Locale.US)
            host in ALLOWED_APK_HOSTS || host.endsWith(".release-assets.githubusercontent.com")
        } catch (_: Exception) {
            false
        }
    }

    private fun openFollowingHttpsRedirects(
        startUrl: String,
        headers: Map<String, String>,
        connectTimeoutMs: Int,
        readTimeoutMs: Int
    ): HttpURLConnection {
        var currentUrl = startUrl
        var redirects = 0
        while (redirects < 6) {
            if (!isAllowedGitHubUrl(currentUrl)) {
                throw IllegalStateException("Blocked request to untrusted host.")
            }
            val url = URL(currentUrl)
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
                if (location.isBlank()) throw IllegalStateException("Empty redirect location.")
                currentUrl = URL(url, location).toString()
                redirects++
            } else {
                return conn
            }
        }
        throw IllegalStateException("Too many redirects while contacting GitHub Releases.")
    }

    fun shouldRunStartupCheck(context: Context): Boolean {
        val lastMs = AppPreferences.getLastApkAutoCheckMs(context)
        return (System.currentTimeMillis() - lastMs) >= STARTUP_CHECK_INTERVAL_MS
    }

    suspend fun checkLatestRelease(context: Context): UpdateCheckResult = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            val installedVersion = context.applicationContext.getInstalledAppVersion()
            conn = openFollowingHttpsRedirects(
                startUrl = LATEST_RELEASE_API,
                headers = mapOf(
                    "Accept" to "application/vnd.github+json",
                    "User-Agent" to "BSEB-Topper-Studio-Android/${installedVersion.name}",
                    "Cache-Control" to "no-cache",
                    "Pragma" to "no-cache"
                ),
                connectTimeoutMs = 12000,
                readTimeoutMs = 12000
            )

            val status = conn.responseCode
            if (status == 404) {
                return@withContext UpdateCheckResult.Error("No published GitHub release found yet for this repository.")
            }
            if (status !in 200..299) {
                return@withContext UpdateCheckResult.Error("GitHub API returned HTTP $status. Please try again later.")
            }

            val body = BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { reader ->
                val sb = StringBuilder()
                val buf = CharArray(4096)
                var total = 0
                while (true) {
                    val n = reader.read(buf)
                    if (n <= 0) break
                    total += n
                    if (total > MAX_API_RESPONSE_CHARS) {
                        throw IllegalStateException("GitHub release metadata exceeds size limit.")
                    }
                    sb.append(buf, 0, n)
                }
                sb.toString()
            }
            val json = JSONObject(body)

            val tagName = json.optString("tag_name").trim()
            val releaseName = json.optString("name").trim().ifEmpty { tagName }
            val releaseNotes = json.optString("body").trim().ifEmpty { "Latest stability improvements and offline Bihar Board content updates." }
            val rawHtmlUrl = json.optString("html_url").trim()
            val htmlUrl = if (isAllowedGitHubUrl(rawHtmlUrl)) rawHtmlUrl else "https://github.com/$GITHUB_REPO/releases"
            val publishedAt = json.optString("published_at").trim().take(10)

            val assets = json.optJSONArray("assets")
            var chosenApkName = ""
            var chosenApkUrl = ""
            var chosenApkSize = 0L
            var chosenApkSha256 = ""
            var chosenScore = -1

            if (assets != null) {
                val installedVariant = detectInstalledApkVariant(context.applicationContext)
                val prefers64Bit = Build.SUPPORTED_64_BIT_ABIS.isNotEmpty()
                val supportsArm32 = Build.SUPPORTED_32_BIT_ABIS.any { it.contains("armeabi-v7a", ignoreCase = true) }
                for (i in 0 until assets.length()) {
                    val asset = assets.optJSONObject(i) ?: continue
                    val name = asset.optString("name")
                    val dlUrl = asset.optString("browser_download_url")
                    val size = asset.optLong("size", 0L)
                    val digestRaw = asset.optString("digest").trim()
                    val sha256 = if (digestRaw.startsWith("sha256:", ignoreCase = true)) {
                        digestRaw.substringAfter(":").trim().lowercase(Locale.US)
                            .takeIf { it.matches(Regex("^[0-9a-f]{64}$")) }.orEmpty()
                    } else ""
                    if (isAllowedGitHubUrl(dlUrl)) {
                        val score = scoreApkAssetForDevice(
                            name = name,
                            prefers64Bit = prefers64Bit,
                            supportsArm32 = supportsArm32,
                            installedVariant = installedVariant
                        )
                        if (score > chosenScore) {
                            chosenScore = score
                            chosenApkName = name
                            chosenApkUrl = dlUrl
                            chosenApkSize = size
                            chosenApkSha256 = sha256
                        }
                    }
                }
            }

            if (chosenApkUrl.isEmpty()) {
                return@withContext UpdateCheckResult.NoApkInRelease(tagName.ifEmpty { "latest" }, htmlUrl)
            }

            val isNewer = isRemoteVersionNewer(
                remoteTag = tagName,
                installedVersionName = installedVersion.name,
                installedVersionCode = installedVersion.code
            )

            if (!isNewer) {
                return@withContext UpdateCheckResult.UpToDate(
                    currentVersion = installedVersion.name,
                    latestTag = tagName
                )
            }

            UpdateCheckResult.UpdateAvailable(
                GitHubReleaseInfo(
                    tagName = tagName,
                    releaseName = releaseName,
                    releaseNotes = releaseNotes,
                    htmlUrl = htmlUrl,
                    publishedAt = publishedAt,
                    apkName = chosenApkName,
                    apkDownloadUrl = chosenApkUrl,
                    apkSizeBytes = chosenApkSize,
                    apkSha256 = chosenApkSha256
                )
            )
        } catch (ex: Exception) {
            UpdateCheckResult.Error(ex.localizedMessage ?: "Network error while checking GitHub Releases.")
        } finally {
            conn?.disconnect()
        }
    }

    internal fun detectInstalledApkVariantFromEntries(entryNames: Sequence<String>): InstalledApkVariant {
        var hasArm64 = false
        var hasArm32 = false
        for (entry in entryNames) {
            if (!hasArm64 && entry.startsWith("lib/arm64-v8a/")) {
                hasArm64 = true
            } else if (!hasArm32 && entry.startsWith("lib/armeabi-v7a/")) {
                hasArm32 = true
            }
            if (hasArm64 && hasArm32) break
        }
        return when {
            hasArm64 && hasArm32 -> InstalledApkVariant.UNIVERSAL
            hasArm64 -> InstalledApkVariant.ARM64_V8A
            hasArm32 -> InstalledApkVariant.ARMEABI_V7A
            else -> InstalledApkVariant.UNKNOWN
        }
    }

    internal fun detectInstalledApkVariant(context: Context): InstalledApkVariant {
        return try {
            val appInfo = context.applicationInfo
            val apkPaths = buildList {
                appInfo.sourceDir?.takeIf { it.isNotBlank() }?.let { add(it) }
                appInfo.splitSourceDirs?.forEach { split ->
                    if (!split.isNullOrBlank()) add(split)
                }
            }
            if (apkPaths.isEmpty()) return InstalledApkVariant.UNKNOWN
            val allLibEntries = sequence {
                for (path in apkPaths) {
                    val file = File(path)
                    if (!file.isFile) continue
                    ZipFile(file).use { zip ->
                        val entries = zip.entries()
                        while (entries.hasMoreElements()) {
                            val name = entries.nextElement().name
                            if (name.startsWith("lib/")) yield(name)
                        }
                    }
                }
            }
            detectInstalledApkVariantFromEntries(allLibEntries)
        } catch (_: Exception) {
            InstalledApkVariant.UNKNOWN
        }
    }

    internal fun isApkNameMatchingVariant(name: String, variant: InstalledApkVariant): Boolean {
        val lower = name.lowercase(Locale.US)
        return when (variant) {
            InstalledApkVariant.UNIVERSAL -> lower.contains("universal")
            InstalledApkVariant.ARM64_V8A -> lower.contains("arm64-v8a")
            InstalledApkVariant.ARMEABI_V7A -> lower.contains("armeabi-v7a")
            InstalledApkVariant.UNKNOWN -> true
        }
    }

    internal fun scoreApkAssetForDevice(
        name: String,
        prefers64Bit: Boolean,
        supportsArm32: Boolean,
        installedVariant: InstalledApkVariant = InstalledApkVariant.UNKNOWN
    ): Int {
        val lowerName = name.lowercase(Locale.US)
        if (!lowerName.endsWith(".apk") || lowerName.contains("debug")) return -1
        val isArm64 = lowerName.contains("arm64-v8a")
        val isArm32 = lowerName.contains("armeabi-v7a")
        val isUniversal = lowerName.contains("universal")
        val isX86 = lowerName.contains("x86_64") || lowerName.contains("x86")
        if (isX86 && !isUniversal) return -1

        val variantScore = when (installedVariant) {
            InstalledApkVariant.UNIVERSAL -> when {
                isUniversal -> 120
                prefers64Bit && isArm64 -> 80
                !prefers64Bit && isArm32 -> 80
                prefers64Bit && isArm32 && supportsArm32 -> 20
                else -> -1
            }
            InstalledApkVariant.ARM64_V8A -> when {
                isArm64 -> 120
                isUniversal -> 80
                prefers64Bit && isArm32 && supportsArm32 -> 20
                else -> -1
            }
            InstalledApkVariant.ARMEABI_V7A -> when {
                isArm32 -> 120
                isUniversal -> 80
                else -> -1
            }
            InstalledApkVariant.UNKNOWN -> null
        }
        if (variantScore != null) return variantScore

        return when {
            prefers64Bit && isArm64 -> 100
            !prefers64Bit && isArm32 -> 100
            isUniversal -> 50
            prefers64Bit && isArm32 && supportsArm32 -> 20
            !isArm64 && !isArm32 -> 10
            else -> -1
        }
    }

    fun isRemoteVersionNewer(
        remoteTag: String,
        installedVersionName: String,
        installedVersionCode: Long
    ): Boolean {
        val cleanRemote = remoteTag.trim().removePrefix("v").removePrefix("V")
        val cleanLocal = installedVersionName.trim().removePrefix("v").removePrefix("V")
            .substringBefore("-")

        if (cleanRemote.isEmpty()) return false

        val remoteBase = Regex("(?:^|[-_])v?(\\d+(?:\\.\\d+){1,3})(?:$|[-_])", RegexOption.IGNORE_CASE)
            .find(remoteTag.trim())
            ?.groupValues
            ?.getOrNull(1)
            ?: cleanRemote.substringBefore("-")
        val remoteSemver = parseVersionParts(remoteBase)
        val localSemver = parseVersionParts(cleanLocal)

        if (remoteSemver.isNotEmpty() && localSemver.isNotEmpty()) {
            val maxLen = maxOf(remoteSemver.size, localSemver.size)
            for (i in 0 until maxLen) {
                val r = remoteSemver.getOrElse(i) { 0 }
                val l = localSemver.getOrElse(i) { 0 }
                if (r > l) return true
                if (r < l) return false
            }
        }

        // Compare optional build number suffix (e.g., v1.0.0-build.5 or apk-build-12) against versionCode
        val buildMatch = Regex("(?:build|run|rev|r)[._-]?(\\d+)", RegexOption.IGNORE_CASE).find(cleanRemote)
        val remoteBuildNum = buildMatch?.groupValues?.getOrNull(1)?.toIntOrNull()
        if (remoteBuildNum != null) {
            return remoteBuildNum.toLong() > installedVersionCode
        }

        // If tags differ and remote isn't strictly older SemVer, check if exact tag differs when non-semver (e.g. latest-apk-2026)
        return remoteSemver.isEmpty() && !cleanRemote.equals(cleanLocal, ignoreCase = true)
    }

    private fun parseVersionParts(raw: String): List<Long> {
        val match = Regex("^(\\d+(?:\\.\\d+){0,3})").find(raw) ?: return emptyList()
        return match.groupValues[1].split(".").mapNotNull { it.toLongOrNull() }
    }

    suspend fun downloadApk(
        context: Context,
        release: GitHubReleaseInfo,
        onProgress: (percent: Int, downloadedBytes: Long, totalBytes: Long) -> Unit
    ): Result<File> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            if (!isAllowedGitHubUrl(release.apkDownloadUrl)) {
                return@withContext Result.failure(IllegalArgumentException("APK URL must be hosted on HTTPS GitHub Releases."))
            }

            val baseDownloads = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
                ?: context.cacheDir
            val updatesDir = File(baseDownloads, "updates")
            if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                return@withContext Result.failure(IllegalStateException("Unable to create updates folder."))
            }

            // Clear previously downloaded APKs so storage stays clean
            updatesDir.listFiles()?.forEach { oldFile ->
                if (oldFile.name.endsWith(".apk", ignoreCase = true)) {
                    oldFile.delete()
                }
            }

            val safeFileName = release.apkName
                .replace(Regex("[^A-Za-z0-9._-]"), "_")
                .ifBlank { "abhyasos-update.apk" }
            val outFile = File(updatesDir, safeFileName)

            conn = openFollowingHttpsRedirects(
                startUrl = release.apkDownloadUrl,
                headers = mapOf(
                    "User-Agent" to "AbhyasOS-Android/${context.getInstalledAppVersion().name}"
                ),
                connectTimeoutMs = 15000,
                readTimeoutMs = 30000
            )

            val status = conn.responseCode
            if (status !in 200..299) {
                return@withContext Result.failure(IllegalStateException("APK download failed with HTTP $status"))
            }
            if (!isAllowedGitHubUrl(conn.url.toString())) {
                return@withContext Result.failure(IllegalStateException("Blocked redirect to untrusted host."))
            }

            val totalBytes = if (conn.contentLengthLong > 0L) conn.contentLengthLong else release.apkSizeBytes
            if (totalBytes > MAX_APK_BYTES) {
                return@withContext Result.failure(IllegalStateException("APK exceeds maximum allowed size limit."))
            }
            var downloaded = 0L
            var lastReportedPct = -1
            val shaDigest = MessageDigest.getInstance("SHA-256")

            BufferedInputStream(conn.inputStream).use { input ->
                FileOutputStream(outFile).use { output ->
                    val buffer = ByteArray(16384)
                    var read: Int
                    while (input.read(buffer).also { read = it } != -1) {
                        downloaded += read
                        if (downloaded > MAX_APK_BYTES) {
                            throw IllegalStateException("APK exceeds maximum allowed size limit.")
                        }
                        shaDigest.update(buffer, 0, read)
                        output.write(buffer, 0, read)
                        val pct = if (totalBytes > 0L) {
                            ((downloaded * 100L) / totalBytes).toInt().coerceIn(0, 100)
                        } else {
                            0
                        }
                        if (pct != lastReportedPct || downloaded == totalBytes) {
                            lastReportedPct = pct
                            withContext(Dispatchers.Main) {
                                onProgress(pct, downloaded, totalBytes)
                            }
                        }
                    }
                    output.flush()
                }
            }

            val actualSha256 = shaDigest.digest().joinToString("") { "%02x".format(it) }
            if (release.apkSha256.isNotBlank() && !actualSha256.equals(release.apkSha256, ignoreCase = true)) {
                outFile.delete()
                return@withContext Result.failure(IllegalStateException("Downloaded APK SHA-256 digest mismatch."))
            }

            if (!verifyApkIntegrity(context, outFile, conn.contentLengthLong)) {
                outFile.delete()
                return@withContext Result.failure(IllegalStateException("Downloaded APK failed integrity or signature verification."))
            }

            Result.success(outFile)
        } catch (ex: Exception) {
            Result.failure(ex)
        } finally {
            conn?.disconnect()
        }
    }

    @Suppress("DEPRECATION")
    private fun getInstalledSigningCertSha256(context: Context): Set<String> {
        return try {
            val pm = context.packageManager
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageManager.GET_SIGNING_CERTIFICATES
            } else {
                PackageManager.GET_SIGNATURES
            }
            val pkgInfo = pm.getPackageInfo(context.packageName, flags)
            val sigs = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                pkgInfo.signingInfo?.apkContentsSigners
            } else {
                pkgInfo.signatures
            } ?: return emptySet()
            sigs.map { sig ->
                MessageDigest.getInstance("SHA-256").digest(sig.toByteArray())
                    .joinToString("") { "%02x".format(it) }
            }.toSet()
        } catch (_: Exception) {
            emptySet()
        }
    }

    internal fun hasValidApkZipMagic(apkFile: File): Boolean {
        if (!apkFile.isFile || apkFile.length() < 4L) return false
        val header = ByteArray(4)
        return try {
            apkFile.inputStream().use { input ->
                if (input.read(header) != 4) return false
            }
            header[0] == 0x50.toByte() &&
                header[1] == 0x4B.toByte() &&
                header[2] == 0x03.toByte() &&
                header[3] == 0x04.toByte()
        } catch (_: Exception) {
            false
        }
    }

    internal fun isReleaseApkFileValid(
        apkFile: File,
        expectedLength: Long,
        expectedSha256: String = ""
    ): Boolean {
        if (!apkFile.isFile || apkFile.length() < 1024L) return false
        if (expectedLength > 0L && apkFile.length() != expectedLength) return false
        if (!hasValidApkZipMagic(apkFile)) return false
        val cleanSha = expectedSha256.trim()
        if (cleanSha.isNotEmpty()) {
            if (cleanSha.length != 64) return false
            val digest = MessageDigest.getInstance("SHA-256")
            apkFile.inputStream().use { input ->
                val buf = ByteArray(16 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    digest.update(buf, 0, n)
                }
            }
            val actualSha = digest.digest().joinToString("") { "%02x".format(it) }
            if (!actualSha.equals(cleanSha, ignoreCase = true)) return false
        }
        return true
    }

    internal fun doCertFingerprintsMatch(installedCerts: Set<String>, archiveCerts: Set<String>): Boolean {
        val normInstalled = installedCerts.map { it.trim().lowercase(Locale.US) }.filter { it.isNotEmpty() }.toSet()
        val normArchive = archiveCerts.map { it.trim().lowercase(Locale.US) }.filter { it.isNotEmpty() }.toSet()
        return normInstalled.isNotEmpty() && normArchive.intersect(normInstalled).isNotEmpty()
    }

    @Suppress("DEPRECATION")
    private fun verifyApkIntegrity(context: Context, apkFile: File, expectedLength: Long): Boolean {
        if (!isReleaseApkFileValid(apkFile, expectedLength)) return false

        return try {
            val pm = context.packageManager
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageManager.GET_SIGNING_CERTIFICATES
            } else {
                PackageManager.GET_SIGNATURES
            }
            val archiveInfo = pm.getPackageArchiveInfo(apkFile.absolutePath, flags) ?: return false
            if (archiveInfo.packageName != context.packageName) return false

            val archiveSigs = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                archiveInfo.signingInfo?.apkContentsSigners
            } else {
                archiveInfo.signatures
            } ?: return false
            if (archiveSigs.isEmpty()) return false

            val isInstalledDebuggable = (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
            if (!isInstalledDebuggable) {
                val installedCerts = getInstalledSigningCertSha256(context)
                if (installedCerts.isNotEmpty()) {
                    val archiveCerts = archiveSigs.map { sig ->
                        MessageDigest.getInstance("SHA-256").digest(sig.toByteArray())
                            .joinToString("") { "%02x".format(it) }
                    }.toSet()
                    if (!doCertFingerprintsMatch(installedCerts, archiveCerts)) {
                        return false
                    }
                }
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    fun installApk(context: Context, apkFile: File): ApkInstallResult {
        if (!apkFile.exists() || apkFile.length() == 0L) {
            return ApkInstallResult.Error("Downloaded APK file is missing or empty.")
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (!context.packageManager.canRequestPackageInstalls()) {
                val permIntent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${context.packageName}")
                )
                return ApkInstallResult.NeedsUnknownSourcesPermission(permIntent)
            }
        }

        return try {
            val contentUri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                apkFile
            )
            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(contentUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(installIntent)
            ApkInstallResult.InstallerLaunched
        } catch (ex: Exception) {
            ApkInstallResult.Error(ex.localizedMessage ?: "Failed to launch Android package installer.")
        }
    }

    fun launchUnknownSourcesSettings(
        context: Context,
        launcher: ActivityResultLauncher<Intent>,
        primaryIntent: Intent
    ): Boolean {
        val candidates = listOf(
            primaryIntent,
            Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES),
            Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${context.packageName}")
            )
        )
        for (candidate in candidates) {
            if (runCatching { launcher.launch(candidate) }.isSuccess) {
                return true
            }
        }
        return false
    }

    fun getDownloadedReadyApk(context: Context): Pair<File, String>? {
        val path = AppPreferences.getReadyApkPath(context)
        val tag = AppPreferences.getReadyApkTag(context)
        if (path.isBlank() || tag.isBlank()) return null
        val file = File(path)
        if (!file.isFile || file.length() < 1024L) {
            AppPreferences.clearReadyApkInfo(context)
            return null
        }
        val installed = context.applicationContext.getInstalledAppVersion()
        val installedVariant = detectInstalledApkVariant(context.applicationContext)
        if (!isRemoteVersionNewer(tag, installed.name, installed.code) ||
            !isApkNameMatchingVariant(file.name, installedVariant)
        ) {
            AppPreferences.clearReadyApkInfo(context)
            return null
        }
        return file to tag
    }

    fun formatBytes(bytes: Long): String {
        if (bytes <= 0L) return "Unknown size"
        val mb = bytes / (1024.0 * 1024.0)
        return if (mb >= 1.0) {
            String.format(Locale.US, "%.2f MB", mb)
        } else {
            String.format(Locale.US, "%.0f KB", bytes / 1024.0)
        }
    }
}
