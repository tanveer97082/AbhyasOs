package com.abhyasos.prep

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ContentValues
import android.content.Context
import android.content.IntentFilter
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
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
        val offlineEbooks = OfflineClassContentManager.offlineFileFor(this, "official_ebooks.json")
        val otaFile = File(File(filesDir, "ota_bundle"), "notes_data/official_ebooks.json")
        when {
            offlineEbooks != null && offlineEbooks.isFile && offlineEbooks.length() > 20L ->
                offlineEbooks.readText(Charsets.UTF_8)
            otaFile.isFile && otaFile.length() > 20L ->
                otaFile.readText(Charsets.UTF_8)
            else ->
                assets.open("notes_data/official_ebooks.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
        }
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
    val pal = resolveNativeThemePalette()
    val cardBg = pal.panelBg
    val cardStroke = pal.borderColor
    val primaryInk = pal.primaryInk
    val secondaryInk = pal.secondaryInk
    val accentInk = pal.accentColor
    val dp = resources.displayMetrics.density
    val gap = (10 * dp).roundToInt()
    val isEn = printState.studyMedium == StudyMedium.ENGLISH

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
            val needsSource = sub.optString("mappingStatus") == "needs-source" || chaptersArr.length() == 0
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
                text = when {
                    needsSource -> if (isEn) "⏳ Official PDFs pending source" else "⏳ आधिकारिक PDF स्रोत प्रतीक्षारत"
                    isEn -> "${chaptersArr.length()} Chapters · $downloadedCount Saved"
                    else -> "${chaptersArr.length()} अध्याय · $downloadedCount सेव"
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
    val needsSource = sub.optString("mappingStatus") == "needs-source" || chaptersArr.length() == 0
    if (needsSource) {
        val sourceNote = sub.optString("sourceNote").trim()
        val emptyCard = MaterialCardView(this).apply {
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
        val emptyInner = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            val p = (14 * dp).roundToInt()
            setPadding(p, p, p, p)
        }
        emptyInner.addView(TextView(this).apply {
            text = if (isEn) "⏳ Official PDFs pending source" else "⏳ आधिकारिक PDF स्रोत प्रतीक्षारत"
            setTextColor(primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTypeface(null, Typeface.BOLD)
        })
        emptyInner.addView(TextView(this).apply {
            text = sourceNote.ifBlank {
                if (isEn) {
                    "Verified per-chapter official PDFs for this textbook are not yet available from official board portals."
                } else {
                    "इस पाठ्यपुस्तक के सत्यापित अध्याय-वार आधिकारिक PDF अभी बोर्ड पोर्टल पर उपलब्ध नहीं हैं।"
                }
            }
            setTextColor(secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = (6 * dp).roundToInt() }
        })
        emptyCard.addView(emptyInner)
        container.addView(emptyCard)
        return
    }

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
        card.contentDescription = "Ch $chNum. $chTitle · ${metaParts.joinToString(" · ")}"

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
                    contentDescription = if (isEn) "Open PDF" else "पीडीएफ खोलें"
                    backgroundTintList = ColorStateList.valueOf(viewPdfBg)
                    setOnClickListener { openOfficialEbookPdf(ebookId) }
                }
                isDownloading -> {
                    text = if (isEn) "Downloading..." else "डाउनलोड..."
                    contentDescription = if (isEn) "Downloading" else "डाउनलोड हो रहा है"
                    backgroundTintList = ColorStateList.valueOf(secondaryInk)
                    isEnabled = false
                }
                else -> {
                    text = if (isEn) "⬇️ Download" else "⬇️ डाउनलोड"
                    contentDescription = if (isEn) "Download PDF" else "पीडीएफ डाउनलोड करें"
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

