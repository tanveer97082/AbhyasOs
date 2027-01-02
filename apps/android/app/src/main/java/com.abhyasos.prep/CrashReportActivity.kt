package com.abhyasos.prep

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.util.Log
import android.webkit.WebStorage
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.abhyasos.prep.databinding.ActivityCrashReportBinding

class CrashReportActivity : AppCompatActivity() {
    private lateinit var binding: ActivityCrashReportBinding
    private var crashReport = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        runCatching { AppPreferences.applyNightMode(AppPreferences.getThemeMode(this)) }
        super.onCreate(savedInstanceState)
        SystemBarInsets.enableEdgeToEdgeForTheme(this)
        binding = ActivityCrashReportBinding.inflate(layoutInflater)
        setContentView(binding.root)
        SystemBarInsets.applyContainer(window, binding.crashReportRoot)

        crashReport = CrashLog.read(this).orEmpty().take(15 * 1024)
        binding.tvCrashReport.text = crashReport.ifBlank { "No crash report is available." }
        binding.btnCopyCrashLog.setOnClickListener { runSafely("Copy crash report") { copyCrashReport() } }
        binding.btnSendCrashLog.setOnClickListener { runSafely("Send crash log") { sendCrashReport() } }
        binding.btnSafeResetRestart.setOnClickListener { runSafely("Reset and restart") { safeResetAndRestart() } }
        binding.btnCloseCrashReport.setOnClickListener { runSafely("Close crash report") { finish() } }
    }

    private fun runSafely(action: String, block: () -> Unit) {
        try {
            block()
        } catch (ex: Exception) {
            Log.e("CrashReportActivity", "$action failed", ex)
            Toast.makeText(this, "$action could not be completed.", Toast.LENGTH_LONG).show()
        }
    }

    private fun copyCrashReport() {
        if (crashReport.isBlank()) {
            Toast.makeText(this, "No crash report is available to copy.", Toast.LENGTH_SHORT).show()
            return
        }
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        if (clipboard == null) {
            Toast.makeText(this, "Clipboard is unavailable.", Toast.LENGTH_SHORT).show()
            return
        }
        clipboard.setPrimaryClip(ClipData.newPlainText("Crash report", crashReport))
        Toast.makeText(this, "Crash report copied.", Toast.LENGTH_SHORT).show()
    }

    private fun sendCrashReport() {
        if (crashReport.isBlank()) {
            Toast.makeText(this, "No crash report is available to send.", Toast.LENGTH_SHORT).show()
            return
        }
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "AbhyasOS Crash Report")
            putExtra(Intent.EXTRA_TEXT, crashReport)
        }
        val chooser = Intent.createChooser(sendIntent, "Send crash log via")
        if (packageManager.resolveActivity(chooser, PackageManager.MATCH_DEFAULT_ONLY) != null) {
            startActivity(chooser)
        } else {
            Toast.makeText(this, R.string.crash_log_send_failed, Toast.LENGTH_LONG).show()
        }
    }

    private fun safeResetAndRestart() {
        clearTransientCache()
        try {
            WebStorage.getInstance().deleteAllData()
        } catch (ex: Exception) {
            Log.w("CrashReportActivity", "Could not clear WebView storage", ex)
        }
        CrashLog.clear(this)
        val intent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        }
        startActivity(intent)
        finish()
    }

    private fun clearTransientCache() {
        try {
            cacheDir.listFiles()?.forEach { entry ->
                if (!entry.deleteRecursively()) {
                    Log.w("CrashReportActivity", "Could not remove temporary cache entry ${entry.name}")
                }
            }
        } catch (ex: Exception) {
            Log.w("CrashReportActivity", "Could not clear temporary cache", ex)
        }
    }
}
