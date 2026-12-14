package com.bseb.revisionnotes

import android.Manifest
import android.annotation.SuppressLint
import android.app.Dialog
import android.app.DownloadManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.pdf.PdfRenderer
import android.app.ActivityManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.graphics.BitmapFactory
import java.io.ByteArrayOutputStream
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.Base64
import android.util.Log
import android.util.TypedValue
import android.view.GestureDetector
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import android.view.animation.OvershootInterpolator
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.CheckBox
import android.widget.CompoundButton
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import com.bseb.revisionnotes.databinding.DialogPrintStudioBinding
import com.bseb.revisionnotes.databinding.DialogSearchablePickerBinding
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.card.MaterialCardView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.switchmaterial.SwitchMaterial
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import kotlin.math.roundToInt


internal fun MainActivity.registerEbookDownloadReceiver() {
    if (ebookDownloadReceiverRegistered) return
    runCatching {
        ContextCompat.registerReceiver(
            this,
            ebookDownloadReceiver,
            IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
            ContextCompat.RECEIVER_EXPORTED
        )
        ebookDownloadReceiverRegistered = true
    }.onFailure { Log.w("MainActivity", "Could not register DownloadManager receiver", it) }
}


internal fun MainActivity.loadOfficialEbooksCatalog(): JSONObject? {
    officialEbooksCatalogJson?.let { return it }
    val raw = runCatching {
        val otaFile = File(File(filesDir, "ota_bundle"), "notes_data/official_ebooks.json")
        if (otaFile.isFile && otaFile.length() > 20L) otaFile.readText(Charsets.UTF_8)
        else assets.open("notes_data/official_ebooks.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
    }.getOrNull() ?: return null
    return runCatching { JSONObject(raw) }.getOrNull()?.also { officialEbooksCatalogJson = it }
}


internal fun MainActivity.buildOfficialEbookId(subjectId: String, chNum: Int): String {
    val effMed = when {
        AppPreferences.baseSubjectIdOf(subjectId) == "hindi" || AppPreferences.baseSubjectIdOf(subjectId) == "urdu" -> "hi"
        AppPreferences.baseSubjectIdOf(subjectId) == "english" -> "en"
        printState.studyMedium == StudyMedium.ENGLISH -> "en"
        else -> "hi"
    }
    return "ncert_${subjectId}_ch${chNum}_${effMed}"
}


internal fun MainActivity.ebookSubjectDisplayName(sid: String, isEn: Boolean): String {
    val matched = subjectSummaries.firstOrNull { it.id == sid }
    return when (sid) {
        "urdu" -> if (isEn) "Urdu" else "उर्दू"
        "biology" -> if (isEn) "Biology" else "जीव विज्ञान"
        "physics" -> if (isEn) "Physics" else "भौतिकी"
        "chemistry" -> if (isEn) "Chemistry" else "रसायन विज्ञान"
        "mathematics" -> if (isEn) "Mathematics" else "गणित"
        "hindi" -> if (isEn) "Hindi" else "हिंदी"
        "english" -> if (isEn) "English" else "अंग्रेजी"
        else -> matched?.let { if (isEn) it.nameEnglish else it.nameHindi } ?: sid
    }
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.renderEbooksSubjectsLanding() {
    val container = binding.ebooksSubjectsView.ebooksSubjectsGrid
    container.removeAllViews()
    val catalog = loadOfficialEbooksCatalog() ?: return
    val subjectsObj = catalog.optJSONObject("subjects") ?: return
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val pal = resolveNativeThemePalette()
    val cardBg = pal.panelBg
    val cardStroke = pal.borderColor
    val primaryInk = pal.primaryInk
    val secondaryInk = pal.secondaryInk
    val accentInk = pal.accentColor
    val dp = resources.displayMetrics.density
    val gap = (10 * dp).roundToInt()

    val canonicalOrder = listOf("biology", "physics", "chemistry", "mathematics", "hindi", "english", "urdu")
    val filtered = ArrayList<Pair<String, JSONObject>>()
    for (sid in canonicalOrder) {
        val sObj = subjectsObj.optJSONObject(sid) ?: continue
        if (AppPreferences.isSubjectEnabled(this, sid)) {
            filtered.add(sid to sObj)
        }
    }

    var i = 0
    while (i < filtered.size) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = gap }
        }
        for (col in 0..1) {
            val entry = filtered.getOrNull(i + col)
            if (entry == null) {
                row.addView(View(this).apply {
                    layoutParams = LinearLayout.LayoutParams(0, 1, 1f).apply { if (col == 1) marginStart = gap }
                })
                continue
            }
            val (sid, sub) = entry
            val chaptersArr = sub.optJSONArray("chapters") ?: JSONArray()
            val titleText = ebookSubjectDisplayName(sid, isEn)
            var downloadedCount = 0
            for (cIdx in 0 until chaptersArr.length()) {
                val ch = chaptersArr.optJSONObject(cIdx) ?: continue
                val chNum = ch.optInt("ch", cIdx + 1)
                if (isOfficialEbookDownloaded(buildOfficialEbookId(sid, chNum))) downloadedCount++
            }

            val card = MaterialCardView(this).apply {
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                    if (col == 1) marginStart = gap
                }
                radius = 12 * dp
                cardElevation = 0f
                strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                setCardBackgroundColor(cardBg)
                strokeColor = cardStroke
                isClickable = true
                isFocusable = true
                setOnClickListener { openEbooksSubjectSubpage(sid) }
            }
            val inner = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                val pad = (13 * dp).roundToInt()
                setPadding(pad, pad, pad, pad)
            }
            inner.addView(TextView(this).apply {
                text = "📚 NCERT / BSEB"
                setTextColor(accentInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTypeface(null, Typeface.BOLD)
            })
            inner.addView(TextView(this).apply {
                text = titleText
                setTextColor(primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                setTypeface(null, Typeface.BOLD)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (6 * dp).roundToInt() }
            })
            inner.addView(TextView(this).apply {
                text = if (isEn) {
                    "${chaptersArr.length()} Chapters · $downloadedCount Saved"
                } else {
                    "${chaptersArr.length()} अध्याय · $downloadedCount सेव"
                }
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (4 * dp).roundToInt() }
            })
            card.addView(inner)
            row.addView(card)
        }
        container.addView(row)
        i += 2
    }
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.renderEbooksChaptersSubpage() {
    reconcileActiveEbookDownloads()
    val sid = activeEbookSubjectId ?: return
    val catalog = loadOfficialEbooksCatalog() ?: return
    val subjectsObj = catalog.optJSONObject("subjects") ?: return
    val sub = subjectsObj.optJSONObject(sid) ?: return
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val useEnPdf = (AppPreferences.baseSubjectIdOf(sid) == "english") || (isEn && AppPreferences.baseSubjectIdOf(sid) != "hindi" && AppPreferences.baseSubjectIdOf(sid) != "urdu")
    val pal = resolveNativeThemePalette()
    val cardBg = pal.panelBg
    val cardStroke = pal.borderColor
    val primaryInk = pal.primaryInk
    val secondaryInk = pal.secondaryInk
    val brandSolid = pal.brandSolid
    val viewPdfBg = Color.parseColor("#059669")
    val dp = resources.displayMetrics.density

    binding.ebooksSubpageView.btnEbooksSubpageBack.text = if (isEn) "← All Subjects (सभी विषय)" else "← सभी विषय (All Subjects)"
    binding.ebooksSubpageView.tvEbooksSubpageTitle.text = ebookSubjectDisplayName(sid, isEn)

    val container = binding.ebooksSubpageView.ebooksChaptersContainer
    container.removeAllViews()
    val chaptersArr = sub.optJSONArray("chapters") ?: JSONArray()

    for (idx in 0 until chaptersArr.length()) {
        val ch = chaptersArr.optJSONObject(idx) ?: continue
        val chNum = ch.optInt("ch", idx + 1)
        val ebookId = buildOfficialEbookId(sid, chNum)
        val chTitle = if (useEnPdf) {
            ch.optString("titleEn").ifBlank { ch.optString("titleHi") }
        } else {
            ch.optString("titleHi").ifBlank { ch.optString("titleEn") }
        }
        val pdfUrl = if (useEnPdf) {
            ch.optString("urlEn").ifBlank { ch.optString("urlHi") }
        } else {
            ch.optString("urlHi").ifBlank { ch.optString("urlEn") }
        }
        if (pdfUrl.isBlank()) continue
        val isRationalized = ch.optBoolean("bsebRationalized", false)
        val isDownloaded = isOfficialEbookDownloaded(ebookId)
        val isDownloading = ebookId in downloadingEbookIds

        val card = MaterialCardView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = (8 * dp).roundToInt() }
            radius = 10 * dp
            cardElevation = 0f
            strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
            setCardBackgroundColor(cardBg)
            strokeColor = cardStroke
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            val p = (12 * dp).roundToInt()
            setPadding(p, p, p, p)
        }
        val textCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = (10 * dp).roundToInt()
            }
        }
        textCol.addView(TextView(this).apply {
            text = "Ch $chNum. $chTitle"
            setTextColor(primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTypeface(null, Typeface.BOLD)
        })
        val metaParts = ArrayList<String>()
        metaParts.add(if (useEnPdf) "English Medium" else if (AppPreferences.baseSubjectIdOf(sid) == "urdu") "Urdu / BSEB" else "हिंदी माध्यम")
        if (isRationalized) {
            metaParts.add(if (isEn) "BSEB Syllabus (NCERT Deleted)" else "BSEB पाठ्यक्रम (NCERT से हटाया)")
        }
        textCol.addView(TextView(this).apply {
            text = metaParts.joinToString(" · ")
            setTextColor(if (isRationalized) Color.parseColor("#D97706") else secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = (3 * dp).roundToInt() }
        })

        val actionBtn = MaterialButton(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                (34 * dp).roundToInt()
            )
            insetTop = 0
            insetBottom = 0
            minWidth = 0
            minimumWidth = 0
            val pH = (11 * dp).roundToInt()
            setPadding(pH, 0, pH, 0)
            cornerRadius = (8 * dp).roundToInt()
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.WHITE)
            when {
                isDownloaded -> {
                    text = "👁️ Open PDF"
                    backgroundTintList = ColorStateList.valueOf(viewPdfBg)
                    setOnClickListener { openOfficialEbookPdf(ebookId) }
                }
                isDownloading -> {
                    text = if (isEn) "Downloading..." else "डाउनलोड..."
                    backgroundTintList = ColorStateList.valueOf(secondaryInk)
                    isEnabled = false
                }
                else -> {
                    text = if (isEn) "⬇️ Download" else "⬇️ डाउनलोड"
                    backgroundTintList = ColorStateList.valueOf(brandSolid)
                    setOnClickListener {
                        enqueueOfficialEbookDownload(ebookId, pdfUrl, chTitle)
                        renderEbooksChaptersSubpage()
                    }
                }
            }
        }
        row.addView(textCol)
        row.addView(actionBtn)
        card.addView(row)
        container.addView(card)
    }
}


internal fun MainActivity.sanitizeEbookSlug(ebookId: String): String {
    val clean = ebookId.trim()
        .replace("\u0000", "")
        .replace(Regex("[/\\\\]+"), "_")
        .replace(Regex("[^A-Za-z0-9._-]"), "_")
        .replace(Regex("\\.{2,}"), "_")
        .trimStart('.')
        .take(92)
    return clean.ifBlank { "ebook" }
}


internal fun MainActivity.resolvePublicEbookFile(ebookId: String): File {
    val safeId = sanitizeEbookSlug(ebookId)
    val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
    val dir = File(downloadsDir, "AbhyasOS/NCERT")
    val canonicalDir = dir.canonicalFile
    val target = File(canonicalDir, "$safeId.pdf").canonicalFile
    require(target.parentFile == canonicalDir) { "Invalid public ebook path" }
    return target
}

internal fun MainActivity.resolveLegacyPublicEbookFile(ebookId: String): File {
    val safeId = sanitizeEbookSlug(ebookId)
    val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
    val dir = File(downloadsDir, "BSEB_Topper_Studio/NCERT")
    val canonicalDir = dir.canonicalFile
    val target = File(canonicalDir, "$safeId.pdf").canonicalFile
    require(target.parentFile == canonicalDir) { "Invalid legacy public ebook path" }
    return target
}


internal fun MainActivity.resolveOfficialEbookFile(ebookId: String): File {
    val safeId = sanitizeEbookSlug(ebookId)
    val dir = File(filesDir, "ebooks").apply { mkdirs() }
    val canonicalDir = dir.canonicalFile
    val target = File(canonicalDir, "$safeId.pdf").canonicalFile
    require(target.parentFile == canonicalDir) { "Invalid ebook path" }
    return target
}


private const val MAX_EBOOK_PDF_BYTES = 80L * 1024L * 1024L

internal fun MainActivity.isTrustedDownloadManagerUri(localUri: Uri): Boolean {
    val rawStr = localUri.toString()
    if (rawStr.isBlank() || rawStr.contains("\u0000")) return false
    val scheme = localUri.scheme?.lowercase(Locale.US).orEmpty()
    return when (scheme) {
        "content" -> {
            val auth = localUri.authority?.lowercase(Locale.US).orEmpty()
            val allowedAuthorities = setOf(
                "downloads",
                "com.android.providers.downloads.documents",
                MediaStore.AUTHORITY.lowercase(Locale.US)
            )
            if (auth !in allowedAuthorities) return false
            val mime = runCatching { contentResolver.getType(localUri) }.getOrNull()?.lowercase(Locale.US).orEmpty()
            mime.isBlank() || mime == "application/pdf" || mime == "application/octet-stream"
        }
        "file" -> {
            val rawPath = localUri.path.orEmpty()
            if (rawPath.isBlank() || rawPath.contains("..") || rawPath.contains("\\")) return false
            runCatching {
                val candidate = File(rawPath).canonicalFile
                if (!candidate.isFile || !candidate.canRead()) return@runCatching false
                val len = candidate.length()
                if (len <= 1024L || len > MAX_EBOOK_PDF_BYTES) return@runCatching false
                val allowedRoots = listOfNotNull(
                    runCatching {
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS).canonicalFile
                    }.getOrNull(),
                    runCatching { getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)?.canonicalFile }.getOrNull(),
                    runCatching { getExternalFilesDir(null)?.canonicalFile }.getOrNull()
                )
                allowedRoots.any { root ->
                    candidate.path.startsWith(root.path + File.separator)
                }
            }.getOrDefault(false)
        }
        else -> false
    }
}

internal fun MainActivity.copyDownloadedEbookUriToPrivate(ebookId: String, localUri: Uri): Boolean {
    if (!isTrustedDownloadManagerUri(localUri)) {
        Log.w("MainActivity", "Rejected untrusted download URI for $ebookId")
        return false
    }
    return runCatching {
        val dest = resolveOfficialEbookFile(ebookId)
        dest.parentFile?.mkdirs()
        val tmp = File(dest.parentFile, "${dest.name}.tmp")
        try {
            val inputStream = contentResolver.openInputStream(localUri) ?: return@runCatching false
            inputStream.use { input ->
                FileOutputStream(tmp).use { output ->
                    val buf = ByteArray(16 * 1024)
                    var read: Int
                    var total = 0L
                    var checkedHeader = false
                    while (input.read(buf).also { read = it } != -1) {
                        if (!checkedHeader && read > 0) {
                            checkedHeader = true
                            val head = String(buf, 0, minOf(read, 32), Charsets.US_ASCII).trimStart()
                            require(head.startsWith("%PDF-")) { "Downloaded file is not a valid PDF" }
                        }
                        total += read
                        require(total <= MAX_EBOOK_PDF_BYTES) { "Downloaded PDF exceeds size limit" }
                        output.write(buf, 0, read)
                    }
                    require(total > 1024L) { "Downloaded PDF is empty or incomplete" }
                    output.flush()
                }
            }
            if (!isValidPdfFile(tmp)) return@runCatching false
            if (dest.exists()) dest.delete()
            if (!tmp.renameTo(dest)) {
                tmp.copyTo(dest, overwrite = true)
                tmp.delete()
            }
            isValidPdfFile(dest)
        } finally {
            if (tmp.exists()) tmp.delete()
        }
    }.onFailure {
        Log.w("MainActivity", "Could not copy downloaded ebook $ebookId", it)
    }.getOrDefault(false)
}


internal fun MainActivity.reconcileActiveEbookDownloads() {
    if (activeEbookDownloadIds.isEmpty()) return
    val dm = getSystemService(Context.DOWNLOAD_SERVICE) as? DownloadManager ?: return
    val finishedIds = ArrayList<Long>()
    for ((dlId, entry) in activeEbookDownloadIds) {
        val (ebookId, _) = entry
        var stillActive = false
        runCatching {
            dm.query(DownloadManager.Query().setFilterById(dlId))?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val stCol = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS)
                    val st = if (stCol >= 0) cursor.getInt(stCol) else DownloadManager.STATUS_FAILED
                    if (st == DownloadManager.STATUS_PENDING ||
                        st == DownloadManager.STATUS_RUNNING ||
                        st == DownloadManager.STATUS_PAUSED
                    ) {
                        stillActive = true
                    } else if (st == DownloadManager.STATUS_SUCCESSFUL && !isOfficialEbookDownloaded(ebookId)) {
                        val remoteUriCol = cursor.getColumnIndex(DownloadManager.COLUMN_URI)
                        val remoteUriStr = if (remoteUriCol >= 0) cursor.getString(remoteUriCol).orEmpty() else ""
                        val remoteAllowed = remoteUriStr.isBlank() || isOfficialEbookUrlAllowed(remoteUriStr)
                        val uriCol = cursor.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI)
                        val uriStr = if (uriCol >= 0) cursor.getString(uriCol).orEmpty() else ""
                        if (remoteAllowed && uriStr.isNotBlank()) {
                            lifecycleScope.launch(Dispatchers.IO) {
                                copyDownloadedEbookUriToPrivate(ebookId, Uri.parse(uriStr))
                            }
                        }
                    }
                }
            }
        }
        if (!stillActive) {
            finishedIds.add(dlId)
            downloadingEbookIds.remove(ebookId)
        }
    }
    finishedIds.forEach { activeEbookDownloadIds.remove(it) }
}


internal fun MainActivity.isValidPdfFile(file: File): Boolean {
    if (!file.isFile || file.length() <= 1024L) return false
    return runCatching {
        file.inputStream().use { input ->
            val head = ByteArray(16)
            val n = input.read(head)
            if (n < 5) return@runCatching false
            String(head, 0, n, Charsets.US_ASCII).trimStart().startsWith("%PDF-")
        }
    }.getOrDefault(false)
}


internal fun MainActivity.isOfficialEbookDownloaded(ebookId: String): Boolean {
    return runCatching {
        val priv = resolveOfficialEbookFile(ebookId)
        if (isValidPdfFile(priv)) return true
        val pub = resolvePublicEbookFile(ebookId)
        if (isValidPdfFile(pub)) return true
        isValidPdfFile(resolveLegacyPublicEbookFile(ebookId))
    }.getOrDefault(false)
}


internal fun MainActivity.isOfficialEbookUrlAllowed(rawUrl: String): Boolean {
    val allowedHosts = setOf(
        "ncert.nic.in",
        "epathshala.nic.in",
        "biharboardonline.bihar.gov.in",
        "biharboardonline.com",
        "secondary.biharboardonline.com",
        "scert.bihar.gov.in",
        "bstbpc.gov.in",
        "raw.githubusercontent.com",
        "github.com",
        "archive.org"
    )
    return runCatching {
        val parsed = URL(rawUrl)
        val host = parsed.host.lowercase(Locale.US)
        parsed.protocol.equals("https", ignoreCase = true) &&
            allowedHosts.any { h -> host == h || host.endsWith(".$h") }
    }.getOrDefault(false)
}


internal fun MainActivity.exportVerifiedEbookToPublicDownloads(ebookId: String, privFile: File) {
    if (!privFile.isFile) return
    val safeId = sanitizeEbookSlug(ebookId)
    val displayName = "$safeId.pdf"
    runCatching {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, displayName)
                put(MediaStore.Downloads.MIME_TYPE, "application/pdf")
                put(
                    MediaStore.Downloads.RELATIVE_PATH,
                    Environment.DIRECTORY_DOWNLOADS + File.separator + "AbhyasOS/NCERT"
                )
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return
            try {
                contentResolver.openOutputStream(uri)?.use { out ->
                    privFile.inputStream().use { input -> input.copyTo(out, bufferSize = 32768) }
                    out.flush()
                }
                val done = ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }
                contentResolver.update(uri, done, null, null)
            } catch (ex: Exception) {
                contentResolver.delete(uri, null, null)
                throw ex
            }
        } else {
            val pubFile = resolvePublicEbookFile(ebookId)
            pubFile.parentFile?.mkdirs()
            privFile.copyTo(pubFile, overwrite = true)
        }
    }
}


internal fun MainActivity.enqueueOfficialEbookDownload(ebookId: String, rawUrl: String, title: String) {
    val hostActivity = this
    if (!isOfficialEbookUrlAllowed(rawUrl)) {
        Toast.makeText(this, "Only official NCERT/BSEB HTTPS PDFs are permitted.", Toast.LENGTH_SHORT).show()
        return
    }
    if (!downloadingEbookIds.add(ebookId)) return
    Toast.makeText(this, "⬇️ Downloading ${title.ifBlank { ebookId }}...", Toast.LENGTH_SHORT).show()

    lifecycleScope.launch(Dispatchers.IO) {
        try {
            val file = resolveOfficialEbookFile(ebookId)
            downloadVerifiedOfficialPdf(rawUrl, file)
            exportVerifiedEbookToPublicDownloads(ebookId, file)
            withContext(Dispatchers.Main) {
                downloadingEbookIds.remove(ebookId)
                if (isFinishing || isDestroyed) return@withContext
                broadcastJsEvent("if (window.onOfficialEbookStatus) window.onOfficialEbookStatus(${JSONObject.quote(ebookId)}, \"downloaded\", ${JSONObject.quote(file.absolutePath)});")
                if (notesMode == NotesMode.EBOOKS && activeEbookSubjectId != null) renderEbooksChaptersSubpage()
                Toast.makeText(hostActivity, "✓ Ready: ${title.ifBlank { ebookId }}", Toast.LENGTH_SHORT).show()
            }
        } catch (ex: Exception) {
            val errMsg = ex.localizedMessage ?: "Download failed"
            withContext(Dispatchers.Main) {
                downloadingEbookIds.remove(ebookId)
                if (isFinishing || isDestroyed) return@withContext
                broadcastJsEvent("if (window.onOfficialEbookStatus) window.onOfficialEbookStatus(${JSONObject.quote(ebookId)}, \"error\", ${JSONObject.quote(errMsg)});")
                if (notesMode == NotesMode.EBOOKS && activeEbookSubjectId != null) renderEbooksChaptersSubpage()
                Toast.makeText(hostActivity, "E-Book download failed: $errMsg", Toast.LENGTH_LONG).show()
            }
        }
    }
}


internal fun MainActivity.resolveVerifiedEbookFile(ebookId: String): File? {
    val privFile = resolveOfficialEbookFile(ebookId)
    if (isValidPdfFile(privFile)) return privFile
    val pubFile = resolvePublicEbookFile(ebookId)
    if (isValidPdfFile(pubFile)) return pubFile
    val legacyPub = resolveLegacyPublicEbookFile(ebookId)
    if (isValidPdfFile(legacyPub)) return legacyPub
    return null
}


internal fun MainActivity.closeActivePdfRendererSession() {
    synchronized(activePdfLock) {
        runCatching { activePdfRenderer?.close() }
        runCatching { activePdfDescriptor?.close() }
        activePdfRenderer = null
        activePdfDescriptor = null
        activePdfEbookId = null
    }
}


internal fun MainActivity.openActivePdfRendererSessionJson(ebookId: String): String {
    if (ebookId.isBlank()) {
        return JSONObject().put("ok", false).put("error", "Missing ebookId").toString()
    }
    val file = resolveVerifiedEbookFile(ebookId)
        ?: return JSONObject().put("ok", false).put("error", "PDF not downloaded yet").toString()
    return synchronized(activePdfLock) {
        try {
            if (activePdfEbookId != ebookId || activePdfRenderer == null) {
                closeActivePdfRendererSession()
                val pfd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
                val renderer = PdfRenderer(pfd)
                activePdfDescriptor = pfd
                activePdfRenderer = renderer
                activePdfEbookId = ebookId
            }
            val pageCount = activePdfRenderer?.pageCount ?: 0
            JSONObject()
                .put("ok", true)
                .put("ebookId", ebookId)
                .put("pageCount", pageCount)
                .put("fileName", file.name)
                .toString()
        } catch (ex: Exception) {
            Log.e("MainActivity", "Failed to open PdfRenderer for $ebookId", ex)
            closeActivePdfRendererSession()
            JSONObject().put("ok", false).put("error", ex.localizedMessage ?: "PDF open failed").toString()
        }
    }
}


/**
 * 2-pass PDF night rendering:
 *  Pass 1 — HSL lightness inversion (L' = 1 - L, blended 0.94) keeping hue
 *           and saturation untouched, so white paper becomes deep obsidian
 *           and black text becomes white without color negatives.
 *  Pass 2 — detect high-variance multi-color photo/diagram blocks in the
 *           original bitmap and composite those exact regions back
 *           un-inverted (with a subtle 1px border), so NCERT diagrams,
 *           photos and charts keep their natural appearance.
 * Caller owns recycling of [source] after this returns.
 */
private fun applyPdfNightLuminanceInversion(source: Bitmap): Bitmap {
    val width = source.width
    val height = source.height
    if (width <= 0 || height <= 0) return source
    val pixels = IntArray(width * height)
    source.getPixels(pixels, 0, width, 0, 0, width, height)

    // Detect diagram/photo blocks on the ORIGINAL pixels first.
    val cell = 64
    val diagramRects = ArrayList<android.graphics.Rect>()
    var blockY = 0
    while (blockY < height) {
        var blockX = 0
        while (blockX < width) {
            val x1 = minOf(blockX + cell, width)
            val y1 = minOf(blockY + cell, height)
            var satSum = 0.0
            var satSqSum = 0.0
            var sampled = 0
            var yy = blockY
            while (yy < y1) {
                var xx = blockX
                while (xx < x1) {
                    val argb = pixels[yy * width + xx]
                    val r = ((argb shr 16) and 0xFF) / 255.0
                    val g = ((argb shr 8) and 0xFF) / 255.0
                    val b = (argb and 0xFF) / 255.0
                    val maxC = maxOf(r, g, b)
                    val minC = minOf(r, g, b)
                    val delta = maxC - minC
                    val lightness = (maxC + minC) / 2.0
                    val saturation = when {
                        delta == 0.0 -> 0.0
                        lightness < 0.5 -> delta / (maxC + minC)
                        else -> delta / (2.0 - maxC - minC)
                    }
                    satSum += saturation
                    satSqSum += saturation * saturation
                    sampled++
                    xx += 4
                }
                yy += 4
            }
            if (sampled > 0) {
                val meanSat = satSum / sampled
                val variance = (satSqSum / sampled) - (meanSat * meanSat)
                val stdSat = kotlin.math.sqrt(maxOf(0.0, variance))
                if (meanSat > 0.32 && stdSat > 0.16) {
                    diagramRects.add(android.graphics.Rect(blockX, blockY, x1, y1))
                }
            }
            blockX += cell
        }
        blockY += cell
    }

    // Pass 1: HSL lightness inversion in place (hue/saturation preserved).
    for (i in pixels.indices) {
        val argb = pixels[i]
        val alpha = (argb ushr 24) and 0xFF
        var r = ((argb shr 16) and 0xFF) / 255.0
        var g = ((argb shr 8) and 0xFF) / 255.0
        var b = (argb and 0xFF) / 255.0
        val maxC = maxOf(r, g, b)
        val minC = minOf(r, g, b)
        val delta = maxC - minC
        var hue = 0.0
        if (delta > 0.0) {
            hue = when (maxC) {
                r -> ((g - b) / delta) % 6.0
                g -> ((b - r) / delta) + 2.0
                else -> ((r - g) / delta) + 4.0
            } * 60.0
            if (hue < 0.0) hue += 360.0
        }
        val lightness0 = (maxC + minC) / 2.0
        val saturation = when {
            delta == 0.0 -> 0.0
            lightness0 < 0.5 -> delta / (maxC + minC)
            else -> delta / (2.0 - maxC - minC)
        }
        val lightness = lightness0 + 0.94 * ((1.0 - lightness0) - lightness0)
        val chroma = (1.0 - kotlin.math.abs(2.0 * lightness - 1.0)) * saturation
        val xVal = chroma * (1.0 - kotlin.math.abs((hue / 60.0) % 2.0 - 1.0))
        val mVal = lightness - chroma / 2.0
        when {
            hue < 60.0 -> { r = chroma; g = xVal; b = 0.0 }
            hue < 120.0 -> { r = xVal; g = chroma; b = 0.0 }
            hue < 180.0 -> { r = 0.0; g = chroma; b = xVal }
            hue < 240.0 -> { r = 0.0; g = xVal; b = chroma }
            hue < 300.0 -> { r = xVal; g = 0.0; b = chroma }
            else -> { r = chroma; g = 0.0; b = xVal }
        }
        val outR = Math.round((r + mVal) * 255.0).toInt().coerceIn(0, 255)
        val outG = Math.round((g + mVal) * 255.0).toInt().coerceIn(0, 255)
        val outB = Math.round((b + mVal) * 255.0).toInt().coerceIn(0, 255)
        pixels[i] = (alpha shl 24) or (outR shl 16) or (outG shl 8) or outB
    }

    val result = Bitmap.createBitmap(pixels, width, height, Bitmap.Config.ARGB_8888)
    if (diagramRects.isNotEmpty()) {
        val canvas = Canvas(result)
        val borderPaint = android.graphics.Paint().apply {
            style = android.graphics.Paint.Style.STROKE
            strokeWidth = 1f
            color = Color.argb(170, 255, 255, 255)
        }
        for (rect in diagramRects) {
            val dst = android.graphics.RectF(
                rect.left.toFloat(), rect.top.toFloat(), rect.right.toFloat(), rect.bottom.toFloat()
            )
            canvas.drawBitmap(source, rect, dst, null)
            canvas.drawRect(dst.left + 0.5f, dst.top + 0.5f, dst.right - 0.5f, dst.bottom - 0.5f, borderPaint)
        }
    }
    return result
}

internal fun MainActivity.renderActivePdfPageJson(ebookId: String, pageIndex: Int, scale: Double, nightMode: Boolean = false): String {
    return synchronized(activePdfLock) {
        try {
            if (activePdfEbookId != ebookId || activePdfRenderer == null) {
                val file = resolveVerifiedEbookFile(ebookId)
                    ?: return@synchronized JSONObject().put("ok", false).put("error", "PDF not found").toString()
                closeActivePdfRendererSession()
                val pfd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
                activePdfDescriptor = pfd
                activePdfRenderer = PdfRenderer(pfd)
                activePdfEbookId = ebookId
            }
            val renderer = activePdfRenderer
                ?: return@synchronized JSONObject().put("ok", false).put("error", "Renderer closed").toString()
            val total = renderer.pageCount
            if (total <= 0) {
                return@synchronized JSONObject().put("ok", false).put("error", "Empty PDF").toString()
            }
            val safeIndex = pageIndex.coerceIn(0, total - 1)
            val safeScale = scale.coerceIn(1.0, 3.0)
            renderer.openPage(safeIndex).use { page ->
                val rawW = (page.width * safeScale * 1.5).toInt().coerceAtLeast(320)
                val cappedW = rawW.coerceAtMost(1500)
                val ratio = cappedW.toDouble() / page.width.coerceAtLeast(1).toDouble()
                val cappedH = (page.height * ratio).toInt().coerceIn(320, 2400)
                val bmp = Bitmap.createBitmap(cappedW, cappedH, Bitmap.Config.ARGB_8888)
                val canvas = Canvas(bmp)
                canvas.drawColor(Color.WHITE)
                page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                val outputBmp = if (nightMode) applyPdfNightLuminanceInversion(bmp) else bmp
                val baos = ByteArrayOutputStream()
                outputBmp.compress(Bitmap.CompressFormat.JPEG, 88, baos)
                if (outputBmp !== bmp && !outputBmp.isRecycled) outputBmp.recycle()
                if (!bmp.isRecycled) bmp.recycle()
                val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
                JSONObject()
                    .put("ok", true)
                    .put("pageIndex", safeIndex)
                    .put("pageCount", total)
                    .put("width", cappedW)
                    .put("height", cappedH)
                    .put("dataUrl", "data:image/jpeg;base64,$b64")
                    .toString()
            }
        } catch (ex: Exception) {
            Log.e("MainActivity", "Failed to render PDF page $pageIndex for $ebookId", ex)
            JSONObject().put("ok", false).put("error", ex.localizedMessage ?: "Page render failed").toString()
        }
    }
}

/**
 * Strictly opens downloaded NCERT PDFs INSIDE our built-in In-App PDF Reader (PdfRenderer).
 * NEVER invokes Intent.ACTION_VIEW or Intent.createChooser.
 */

internal fun MainActivity.openOfficialEbookPdf(ebookId: String): Boolean {
    return try {
        val file = resolveVerifiedEbookFile(ebookId) ?: return false
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            runUiSafely("Open In-App E-Book PDF Reader") {
                showInAppNativePdfDialog(ebookId, file)
            }
        }
        true
    } catch (ex: Exception) {
        Log.e("MainActivity", "Could not open in-app ebook reader for $ebookId", ex)
        false
    }
}


private fun MainActivity.resolveEbookDisplayTitle(ebookId: String): String {
    val fallback = ebookId.replace('_', ' ').uppercase(Locale.US)
    val match = Regex("^ncert_([a-z0-9]+)_ch(\\d+)_([a-z]+)$").matchEntire(ebookId) ?: return fallback
    val sid = match.groupValues[1]
    val chNum = match.groupValues[2].toIntOrNull() ?: return fallback
    val med = match.groupValues[3]
    val catalog = loadOfficialEbooksCatalog() ?: return fallback
    val chapters = catalog.optJSONObject("subjects")?.optJSONObject(sid)?.optJSONArray("chapters") ?: return fallback
    for (i in 0 until chapters.length()) {
        val obj = chapters.optJSONObject(i) ?: continue
        if (obj.optInt("ch", -1) == chNum) {
            val rawTitle = if (med == "en") {
                obj.optString("titleEn").ifBlank { obj.optString("titleHi") }
            } else {
                obj.optString("titleHi").ifBlank { obj.optString("titleEn") }
            }
            if (rawTitle.isNotBlank()) return "Ch $chNum · $rawTitle"
        }
    }
    return fallback
}


@SuppressLint("SetTextI18n", "ClickableViewAccessibility")
internal fun MainActivity.showInAppNativePdfDialog(ebookId: String, file: File) {
    runCatching { activeInAppPdfDialog?.dismiss() }
    val pfd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    val renderer = PdfRenderer(pfd)
    val totalPages = renderer.pageCount.coerceAtLeast(1)
    var currentPage = 0
    var zoomFactor = 1.0f
    var fitWidth = true
    var nightInvert = AppPreferences.isDarkThemeActive(this)
    var chromeVisible = true

    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val themeKey = AppPreferences.getResolvedThemeKey(this)
    val pal = resolveNativeThemePalette()
    val displayTitle = resolveEbookDisplayTitle(ebookId)
    val dialog = Dialog(this, android.R.style.Theme_Black_NoTitleBar_Fullscreen)
    activeInAppPdfDialog = dialog

    fun dp(v: Int): Int = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    fun resolveStageBgColor(): Int = if (nightInvert) {
        when (themeKey) {
            "eye-shield" -> Color.parseColor("#080705")
            "midnight", "navy" -> Color.parseColor("#0B1120")
            "cyber", "high-contrast" -> Color.parseColor("#050505")
            else -> Color.parseColor("#09090B")
        }
    } else {
        when (themeKey) {
            "sepia" -> Color.parseColor("#F4ECD8")
            "editorial" -> Color.parseColor("#FAF8F5")
            "eye-shield" -> Color.parseColor("#F5EFE6")
            else -> Color.parseColor("#E2E8F0")
        }
    }

    fun makeCircleBtn(label: String, wDp: Int = 34, hDp: Int = 34, textSp: Float = 15f): TextView {
        return TextView(this).apply {
            text = label
            setTextColor(pal.primaryInk)
            textSize = textSp
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            isClickable = true
            isFocusable = true
            background = GradientDrawable().apply {
                cornerRadius = dp(18).toFloat()
                setColor(pal.inputBg)
                setStroke(dp(1).coerceAtLeast(1), pal.borderColor)
            }
            layoutParams = LinearLayout.LayoutParams(dp(wDp), dp(hDp))
        }
    }

    val root = FrameLayout(this).apply {
        setBackgroundColor(resolveStageBgColor())
        layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    }

    // Scrollable PDF canvas stage (full screen; top/bottom padding keeps page clear of overlay chrome)
    val stageContainer = FrameLayout(this).apply {
        layoutParams = FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT)
        isClickable = true
        isFocusable = true
    }
    val scrollV = ScrollView(this).apply {
        isFillViewport = true
        layoutParams = FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT)
        setBackgroundColor(resolveStageBgColor())
    }
    val scrollH = HorizontalScrollView(this).apply {
        isFillViewport = true
    }
    val pageImage = ImageView(this).apply {
        scaleType = ImageView.ScaleType.FIT_CENTER
        adjustViewBounds = true
        setPadding(dp(8), dp(58), dp(8), dp(80))
    }
    scrollH.addView(pageImage, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT))
    scrollV.addView(scrollH, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT))
    stageContainer.addView(scrollV)
    root.addView(stageContainer)

    // Compact 48dp glass topbar
    val topBarGlassBg = Color.argb(228, Color.red(pal.panelBg), Color.green(pal.panelBg), Color.blue(pal.panelBg))
    val header = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setBackgroundColor(topBarGlassBg)
        setPadding(dp(10), 0, dp(10), 0)
        elevation = dp(6).toFloat()
        layoutParams = FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, dp(48), Gravity.TOP)
    }
    val btnBack = makeCircleBtn("←", wDp = 34, hDp = 34, textSp = 16f).apply {
        contentDescription = if (isEn) "Back" else "वापस"
        setOnClickListener { dialog.dismiss() }
    }
    val titleTv = TextView(this).apply {
        text = displayTitle
        setTextColor(pal.primaryInk)
        textSize = 13.5f
        typeface = Typeface.DEFAULT_BOLD
        maxLines = 1
        ellipsize = android.text.TextUtils.TruncateAt.END
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
            marginStart = dp(8)
            marginEnd = dp(8)
        }
    }
    val btnNight = makeCircleBtn(if (nightInvert) "☀️" else "🌙", wDp = 36, hDp = 34, textSp = 14f).apply {
        contentDescription = if (isEn) "Toggle Day/Night mode" else "डे/नाइट मोड बदलें"
    }
    val btnMore = makeCircleBtn("⋮", wDp = 34, hDp = 34, textSp = 17f).apply {
        contentDescription = if (isEn) "Share & More" else "शेयर व अधिक"
    }
    header.addView(btnBack)
    header.addView(titleTv)
    header.addView(btnNight, (btnNight.layoutParams as LinearLayout.LayoutParams).apply { marginEnd = dp(6) })
    header.addView(btnMore)
    root.addView(header)

    // Floating bottom glass pill bar: Prev | Page X/Y | Next | Fit-Width toggle | Zoom -/+
    val bottomPill = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dp(8), dp(5), dp(8), dp(5))
        elevation = dp(10).toFloat()
        background = GradientDrawable().apply {
            cornerRadius = dp(28).toFloat()
            setColor(Color.argb(232, Color.red(pal.panelBg), Color.green(pal.panelBg), Color.blue(pal.panelBg)))
            setStroke(dp(1).coerceAtLeast(1), pal.borderColor)
        }
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
        ).apply {
            bottomMargin = dp(14)
            marginStart = dp(8)
            marginEnd = dp(8)
        }
    }
    val btnPrev = makeCircleBtn("◀", wDp = 32, hDp = 34, textSp = 12f)
    val pageIndicatorTv = TextView(this).apply {
        text = "1 / $totalPages"
        setTextColor(pal.primaryInk)
        textSize = 12f
        typeface = Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
        isClickable = true
        isFocusable = true
        setPadding(dp(6), dp(4), dp(6), dp(4))
    }
    val btnNext = makeCircleBtn("▶", wDp = 32, hDp = 34, textSp = 12f)
    val divider1 = View(this).apply {
        setBackgroundColor(pal.borderColor)
        layoutParams = LinearLayout.LayoutParams(dp(1).coerceAtLeast(1), dp(20)).apply {
            marginStart = dp(5)
            marginEnd = dp(5)
        }
    }
    val btnFitWidth = makeCircleBtn("↔", wDp = 36, hDp = 34, textSp = 14f).apply {
        contentDescription = if (isEn) "Fit Width" else "फ़िट चौड़ाई"
    }
    val divider2 = View(this).apply {
        setBackgroundColor(pal.borderColor)
        layoutParams = LinearLayout.LayoutParams(dp(1).coerceAtLeast(1), dp(20)).apply {
            marginStart = dp(5)
            marginEnd = dp(5)
        }
    }
    val btnZoomOut = makeCircleBtn("−", wDp = 30, hDp = 34, textSp = 15f)
    val zoomPctTv = TextView(this).apply {
        text = "100%"
        setTextColor(pal.primaryInk)
        textSize = 11.5f
        typeface = Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
        isClickable = true
        isFocusable = true
        minWidth = dp(42)
        setPadding(dp(2), dp(4), dp(2), dp(4))
    }
    val btnZoomIn = makeCircleBtn("+", wDp = 30, hDp = 34, textSp = 15f)

    bottomPill.addView(btnPrev)
    bottomPill.addView(pageIndicatorTv)
    bottomPill.addView(btnNext)
    bottomPill.addView(divider1)
    bottomPill.addView(btnFitWidth)
    bottomPill.addView(divider2)
    bottomPill.addView(btnZoomOut)
    bottomPill.addView(zoomPctTv)
    bottomPill.addView(btnZoomIn)
    root.addView(bottomPill)

    var currentBmp: Bitmap? = null
    // Night mode is handled by applyPdfNightLuminanceInversion() at render
    // time (2-pass HSL inversion + diagram composite-back), not by a raw
    // ColorMatrix invert filter on the ImageView.

    fun updateChromeControlsUi() {
        pageIndicatorTv.text = "${currentPage + 1} / $totalPages"
        zoomPctTv.text = "${(zoomFactor * 100).roundToInt()}%"
        btnPrev.isEnabled = currentPage > 0
        btnPrev.alpha = if (btnPrev.isEnabled) 1f else 0.4f
        btnNext.isEnabled = currentPage < totalPages - 1
        btnNext.alpha = if (btnNext.isEnabled) 1f else 0.4f

        val atMinZoom = fitWidth || zoomFactor <= 1.0f
        btnZoomOut.isEnabled = !atMinZoom
        btnZoomOut.alpha = if (btnZoomOut.isEnabled) 1f else 0.4f
        val atMaxZoom = !fitWidth && zoomFactor >= 3.0f
        btnZoomIn.isEnabled = !atMaxZoom
        btnZoomIn.alpha = if (btnZoomIn.isEnabled) 1f else 0.4f

        val fitInk = if (isLightColorInt(pal.accentColor)) Color.parseColor("#06131F") else Color.WHITE
        btnFitWidth.background = GradientDrawable().apply {
            cornerRadius = dp(17).toFloat()
            setColor(if (fitWidth) pal.accentColor else pal.inputBg)
            if (!fitWidth) setStroke(dp(1).coerceAtLeast(1), pal.borderColor)
        }
        btnFitWidth.setTextColor(if (fitWidth) fitInk else pal.primaryInk)
        btnNight.text = if (nightInvert) "☀️" else "🌙"
    }

    fun renderCurrentPage() {
        val safePage = currentPage.coerceIn(0, totalPages - 1)
        currentPage = safePage
        updateChromeControlsUi()
        pageImage.colorFilter = null
        val stageBg = resolveStageBgColor()
        root.setBackgroundColor(stageBg)
        scrollV.setBackgroundColor(stageBg)

        runCatching {
            renderer.openPage(safePage).use { page ->
                val screenW = resources.displayMetrics.widthPixels.coerceAtLeast(720)
                val displayW = if (fitWidth) {
                    (screenW - dp(16)).coerceAtLeast(480)
                } else {
                    (screenW * zoomFactor).roundToInt().coerceAtLeast(480)
                }
                val bmpW = displayW.coerceIn(480, 2200)
                val scale = bmpW.toFloat() / page.width.coerceAtLeast(1).toFloat()
                val bmpH = (page.height * scale).toInt().coerceIn(480, 3400)
                val bmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
                val canvas = Canvas(bmp)
                canvas.drawColor(Color.WHITE)
                page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                val displayBmp = if (nightInvert) applyPdfNightLuminanceInversion(bmp) else bmp
                val old = currentBmp
                currentBmp = displayBmp
                pageImage.setImageBitmap(displayBmp)
                pageImage.colorFilter = null
                pageImage.layoutParams = FrameLayout.LayoutParams(
                    if (fitWidth) FrameLayout.LayoutParams.MATCH_PARENT else displayW,
                    FrameLayout.LayoutParams.WRAP_CONTENT
                )
                if (displayBmp !== bmp && !bmp.isRecycled) bmp.recycle()
                if (old != null && !old.isRecycled) old.recycle()
            }
        }
        scrollV.scrollTo(0, 0)
    }

    fun toggleChrome() {
        chromeVisible = !chromeVisible
        if (chromeVisible) {
            header.visibility = View.VISIBLE
            bottomPill.visibility = View.VISIBLE
            header.animate().alpha(1f).translationY(0f).setDuration(180L).start()
            bottomPill.animate().alpha(1f).translationY(0f).setDuration(180L).start()
        } else {
            header.animate().alpha(0f).translationY(-dp(48).toFloat()).setDuration(160L).withEndAction {
                if (!chromeVisible) header.visibility = View.GONE
            }.start()
            bottomPill.animate().alpha(0f).translationY(dp(64).toFloat()).setDuration(160L).withEndAction {
                if (!chromeVisible) bottomPill.visibility = View.GONE
            }.start()
        }
    }

    fun openPageJumpPrompt() {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_NUMBER
            setText("${currentPage + 1}")
            setSelection(text.length)
            gravity = Gravity.CENTER
            hint = "1 - $totalPages"
        }
        MaterialAlertDialogBuilder(this)
            .setTitle(if (isEn) "Jump to Page (1–$totalPages)" else "पेज पर जाएँ (1–$totalPages)")
            .setView(input)
            .setPositiveButton(if (isEn) "Go" else "जाएँ") { _, _ ->
                val target = (input.text.toString().toIntOrNull() ?: (currentPage + 1)) - 1
                currentPage = target.coerceIn(0, totalPages - 1)
                renderCurrentPage()
            }
            .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
            .show()
    }

    fun shareCurrentPdf() {
        runCatching {
            val uri = runCatching {
                FileProvider.getUriForFile(this, "${packageName}.fileprovider", file)
            }.getOrElse {
                val shareDir = File(cacheDir, "shared_pdfs").apply { mkdirs() }
                val tmp = File(shareDir, "${sanitizeEbookSlug(ebookId)}.pdf")
                if (!tmp.exists() || tmp.length() != file.length()) {
                    file.copyTo(tmp, overwrite = true)
                }
                FileProvider.getUriForFile(this, "${packageName}.fileprovider", tmp)
            }
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "application/pdf"
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_SUBJECT, displayTitle)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(Intent.createChooser(sendIntent, if (isEn) "Share NCERT PDF" else "NCERT PDF शेयर करें"))
        }.onFailure {
            Toast.makeText(this, if (isEn) "Could not share PDF" else "PDF शेयर नहीं हो सकी", Toast.LENGTH_SHORT).show()
        }
    }

    val tapDetector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
        override fun onSingleTapUp(e: MotionEvent): Boolean {
            toggleChrome()
            return true
        }
    })
    scrollH.setOnTouchListener { _, ev ->
        tapDetector.onTouchEvent(ev)
        false
    }
    scrollV.setOnTouchListener { _, ev ->
        tapDetector.onTouchEvent(ev)
        false
    }
    stageContainer.setOnClickListener { toggleChrome() }

    btnPrev.setOnClickListener {
        if (currentPage > 0) {
            currentPage--
            renderCurrentPage()
        }
    }
    btnNext.setOnClickListener {
        if (currentPage < totalPages - 1) {
            currentPage++
            renderCurrentPage()
        }
    }
    pageIndicatorTv.setOnClickListener { openPageJumpPrompt() }
    btnFitWidth.setOnClickListener {
        fitWidth = !fitWidth
        if (fitWidth) zoomFactor = 1.0f
        renderCurrentPage()
    }
    btnZoomOut.setOnClickListener {
        fitWidth = false
        zoomFactor = (zoomFactor - 0.25f).coerceIn(1.0f, 3.0f)
        if (zoomFactor <= 1.0f) fitWidth = true
        renderCurrentPage()
    }
    btnZoomIn.setOnClickListener {
        fitWidth = false
        zoomFactor = (zoomFactor + 0.25f).coerceIn(1.0f, 3.0f)
        renderCurrentPage()
    }
    zoomPctTv.setOnClickListener {
        fitWidth = true
        zoomFactor = 1.0f
        renderCurrentPage()
    }
    btnNight.setOnClickListener {
        nightInvert = !nightInvert
        renderCurrentPage()
    }
    btnMore.setOnClickListener { anchor ->
        PopupMenu(this, anchor).apply {
            menu.add(0, 1, 0, if (isEn) "📤 Share PDF" else "📤 PDF शेयर करें")
            menu.add(0, 2, 1, if (isEn) "🔢 Jump to Page…" else "🔢 पेज पर जाएँ…")
            menu.add(0, 3, 2, if (isEn) "🔄 Reset Zoom (Fit Width)" else "🔄 ज़ूम रीसेट (फ़िट चौड़ाई)")
            setOnMenuItemClickListener { item ->
                when (item.itemId) {
                    1 -> { shareCurrentPdf(); true }
                    2 -> { openPageJumpPrompt(); true }
                    3 -> {
                        fitWidth = true
                        zoomFactor = 1.0f
                        renderCurrentPage()
                        true
                    }
                    else -> false
                }
            }
            show()
        }
    }

    dialog.setOnDismissListener {
        runCatching { currentBmp?.recycle() }
        currentBmp = null
        runCatching { renderer.close() }
        runCatching { pfd.close() }
        if (activeInAppPdfDialog === dialog) activeInAppPdfDialog = null
    }

    dialog.setContentView(root)
    dialog.show()
    renderCurrentPage()
}


internal fun MainActivity.openHttpsWithAllowlistRedirects(
    startUrl: String,
    connectTimeoutMs: Int,
    readTimeoutMs: Int,
    userAgent: String = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 BSEBTopperStudio/2.0",
    acceptHeader: String = "*/*",
    isAllowed: (String) -> Boolean
): HttpURLConnection {
    var currentUrl = startUrl
    var redirects = 0
    while (redirects < 6) {
        require(isAllowed(currentUrl)) { "Blocked redirect to unapproved host." }
        val parsed = URL(currentUrl)
        val conn = (parsed.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = connectTimeoutMs
            readTimeout = readTimeoutMs
            instanceFollowRedirects = false
            setRequestProperty("User-Agent", userAgent)
            setRequestProperty("Accept", acceptHeader)
            setRequestProperty("Cache-Control", "no-cache")
        }
        val code = conn.responseCode
        if (code in 301..308) {
            val location = conn.getHeaderField("Location").orEmpty()
            conn.disconnect()
            if (location.isBlank()) throw IllegalStateException("Empty redirect location.")
            currentUrl = URL(parsed, location).toString()
            redirects++
        } else {
            return conn
        }
    }
    throw IllegalStateException("Too many HTTP redirects.")
}


internal fun MainActivity.readBoundedUtf8Text(conn: HttpURLConnection, maxChars: Int): String {
    conn.inputStream.bufferedReader(Charsets.UTF_8).use { reader ->
        val sb = StringBuilder()
        val buf = CharArray(4096)
        while (sb.length < maxChars) {
            val toRead = minOf(buf.size, maxChars - sb.length)
            val n = reader.read(buf, 0, toRead)
            if (n <= 0) break
            sb.append(buf, 0, n)
        }
        return sb.toString()
    }
}


internal fun MainActivity.downloadVerifiedOfficialPdf(rawUrl: String, targetFile: File) {
    require(isOfficialEbookUrlAllowed(rawUrl)) { "Only official NCERT/BSEB HTTPS PDFs are permitted." }
    targetFile.parentFile?.mkdirs()
    val tmpFile = File(targetFile.parentFile, "${targetFile.name}.tmp")
    val conn = openHttpsWithAllowlistRedirects(
        startUrl = rawUrl,
        connectTimeoutMs = 20000,
        readTimeoutMs = 45000,
        acceptHeader = "application/pdf,application/octet-stream;q=0.9,*/*;q=0.8",
        isAllowed = ::isOfficialEbookUrlAllowed
    )
    try {
        val status = conn.responseCode
        if (status !in 200..299) {
            throw IllegalStateException("Server returned HTTP $status for this chapter PDF.")
        }
        require(isOfficialEbookUrlAllowed(conn.url.toString())) { "Redirected to unapproved non-official host." }
        val ctype = conn.contentType.orEmpty().lowercase(Locale.US)
        if (ctype.contains("text/html")) {
            throw IllegalStateException("Official PDF is not hosted on NCERT for this chapter yet — please use Offline A4 Notes.")
        }
        BufferedInputStream(conn.inputStream).use { input ->
            FileOutputStream(tmpFile).use { output ->
                val buf = ByteArray(16 * 1024)
                var read: Int
                var total = 0L
                var checkedHeader = false
                while (input.read(buf).also { read = it } != -1) {
                    if (!checkedHeader && read > 0) {
                        checkedHeader = true
                        val head = String(buf, 0, minOf(read, 32), Charsets.US_ASCII).trimStart()
                        if (!head.startsWith("%PDF-")) {
                            throw IllegalStateException("Official PDF is not available on server — please use Offline A4 Notes.")
                        }
                    }
                    total += read
                    require(total <= MAX_EBOOK_PDF_BYTES) { "PDF exceeds 80 MB limit" }
                    output.write(buf, 0, read)
                }
                require(total > 1024L) { "Downloaded PDF is empty or incomplete." }
                output.flush()
            }
        }
        if (targetFile.exists()) targetFile.delete()
        if (!tmpFile.renameTo(targetFile)) {
            tmpFile.copyTo(targetFile, overwrite = true)
            tmpFile.delete()
        }
    } finally {
        conn.disconnect()
        if (tmpFile.exists()) tmpFile.delete()
    }
}

