package com.bseb.revisionnotes

import android.content.ClipData
import android.content.Context
import android.content.Intent
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * Copies the currently installed APK from PackageManager sourceDir into an isolated
 * FileProvider cache directory and launches Android's native share sheet (WhatsApp,
 * Bluetooth, Nearby Share, Telegram, etc.) without requiring any storage permissions.
 */
object ApkShareHelper {

    private const val SHARED_APK_DIR = "shared_apk"
    private const val SHARED_APK_NAME = "AbhyasOS.apk"

    suspend fun prepareInstalledApk(context: Context): File = withContext(Dispatchers.IO) {
        val appInfo = context.packageManager.getApplicationInfo(context.packageName, 0)
        val sourcePath = appInfo.sourceDir
            ?.takeIf { it.isNotBlank() }
            ?: throw IllegalStateException("Installed APK path is unavailable.")
        val sourceFile = File(sourcePath)
        require(sourceFile.exists() && sourceFile.isFile && sourceFile.canRead()) {
            "Installed APK cannot be read on this device."
        }

        val shareDir = File(context.cacheDir, SHARED_APK_DIR).apply { mkdirs() }
        val canonicalDir = shareDir.canonicalFile
        val targetFile = File(canonicalDir, SHARED_APK_NAME).canonicalFile
        require(targetFile.parentFile == canonicalDir) {
            "Invalid APK share destination."
        }

        sourceFile.inputStream().use { input ->
            targetFile.outputStream().use { output ->
                input.copyTo(output, bufferSize = 65536)
            }
        }
        require(targetFile.exists() && targetFile.length() > 0L) {
            "Could not prepare APK file for sharing."
        }
        targetFile
    }

    fun launchApkShareChooser(context: Context, apkFile: File) {
        val authority = "${context.packageName}.fileprovider"
        val apkUri = FileProvider.getUriForFile(context, authority, apkFile)
        val shareText = "AbhyasOS — Science & Entrance Offline Notes, PYQs, Expected Questions & CBT Practice"
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "application/vnd.android.package-archive"
            putExtra(Intent.EXTRA_STREAM, apkUri)
            putExtra(Intent.EXTRA_SUBJECT, "AbhyasOS APK")
            putExtra(Intent.EXTRA_TEXT, shareText)
            clipData = ClipData.newRawUri(SHARED_APK_NAME, apkUri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        val chooser = Intent.createChooser(sendIntent, "Share AbhyasOS APK").apply {
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(chooser)
    }
}
