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


internal fun MainActivity.loadTopicTaxonomyJson(): JSONObject? {
    cachedTopicTaxonomyJson?.let { return it }
    return runCatching {
        val raw = this.assets.open("notes_data/topic_taxonomy.json").use { it.readBytes().toString(Charsets.UTF_8) }
        JSONObject(raw).also { cachedTopicTaxonomyJson = it }
    }.getOrNull()
}


internal fun MainActivity.getTopicsForChapter(subjectId: String, chapterId: Int): List<JSONObject> {
    val root = loadTopicTaxonomyJson() ?: return emptyList()
    val subObj = root.optJSONObject(subjectId) ?: return emptyList()
    val arr = subObj.optJSONArray(chapterId.toString()) ?: return emptyList()
    val out = ArrayList<JSONObject>(arr.length())
    for (i in 0 until arr.length()) {
        arr.optJSONObject(i)?.let { out.add(it) }
    }
    return out
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.showCustomPdfBuilderDialog(initialScopeMode: String = "book") {
    val hostActivity = this
    val summary = activeSubjectSummary ?: return
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val isUrdu = summary.id == "urdu"
    val useEnSub = !isUrdu && (summary.id == "english" || (isEn && AppPreferences.supportsMediumToggle(summary.id)))
    val subName = when {
        isUrdu -> summary.nameHindi
        useEnSub -> summary.nameEnglish
        else -> summary.nameHindi
    }

    val dark = AppPreferences.isDarkThemeActive(this)
    val panelBg = if (dark) Color.BLACK else Color.WHITE
    val cardBg = if (dark) Color.parseColor("#111315") else ContextCompat.getColor(this, R.color.surface_light_alt)
    val primaryInk = if (dark) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary_light)
    val secondaryInk = if (dark) Color.parseColor("#9CA3AF") else ContextCompat.getColor(this, R.color.text_secondary_light)
    val brandInk = if (dark) Color.parseColor("#5EEAD4") else ContextCompat.getColor(this, R.color.brand_topbar)
    val brandSolid = if (dark) Color.parseColor("#0F4C5C") else ContextCompat.getColor(this, R.color.brand_topbar)
    val borderCol = if (dark) Color.parseColor("#262A30") else ContextCompat.getColor(this, R.color.border_light)
    val softBg = if (dark) Color.parseColor("#0B262B") else Color.parseColor("#E6F2F5")
    val dp = resources.displayMetrics.density
    fun d(v: Int): Int = (v * dp).roundToInt()

    var scopeMode = initialScopeMode
    val selectedUnitIds = linkedSetOf<String>()
    summary.units.firstOrNull()?.id?.let { selectedUnitIds.add(it) }

    var incTheory = printState.includeTheory
    var incTables = printState.includeTables
    var incDiagrams = printState.includeDiagrams
    var incSolved = printState.includeSolvedExamples
    var incBoardVvi = printState.includeVvi || printState.includeShortPyqs || printState.includeLongPyqs
    var incMcqs = printState.includeObjectivePyqs
    var incAnswerKeyAtEnd = !printState.hideAnswers
    var orientLandscape = printState.isLandscape
    var colCount = if (printState.columnCount >= 2) 2 else 1
    var inkBw = printState.inkMode == InkMode.PURE_BW

    val dialog = BottomSheetDialog(this)

    val root = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(panelBg)
    }

    // Header
    val header = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(d(16), d(14), d(12), d(10))
    }
    val titleCol = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    val tvTitle = TextView(this).apply {
        text = if (isEn) "📄 Custom A4 PDF Builder" else "📄 कस्टम A4 PDF स्टूडियो"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setTypeface(null, Typeface.BOLD)
        setTextColor(primaryInk)
    }
    val tvSub = TextView(this).apply {
        val chCount = summary.chapterSummaries.size
        text = "$subName · $chCount ${if (isEn) if (chCount == 1) "Chapter" else "Chapters" else "अध्याय"}"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTextColor(secondaryInk)
    }
    titleCol.addView(tvTitle)
    titleCol.addView(tvSub)
    val btnClose = TextView(this).apply {
        text = "✕"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
        setTypeface(null, Typeface.BOLD)
        setTextColor(secondaryInk)
        gravity = Gravity.CENTER
        layoutParams = LinearLayout.LayoutParams(d(36), d(36))
        setOnClickListener { dialog.dismiss() }
    }
    header.addView(titleCol)
    header.addView(btnClose)
    root.addView(header)

    root.addView(View(this).apply {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, d(1))
        setBackgroundColor(borderCol)
    })

    // Scrollable Body
    val scrollView = ScrollView(this).apply {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, d(420))
        isFillViewport = true
    }
    val body = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(d(16), d(12), d(16), d(14))
    }
    scrollView.addView(body)
    root.addView(scrollView)

    root.addView(View(this).apply {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, d(1))
        setBackgroundColor(borderCol)
    })

    // Footer Actions
    val footer = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        setPadding(d(14), d(10), d(14), d(14))
    }
    val btnGenerateDownload = MaterialButton(this).apply {
        text = if (isEn) "📥 Generate & Download A4 PDF" else "📥 A4 PDF बनाएँ व डाउनलोड करें"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
        setTypeface(null, Typeface.BOLD)
        setTextColor(Color.WHITE)
        backgroundTintList = ColorStateList.valueOf(brandSolid)
        cornerRadius = d(10)
        insetTop = 0
        insetBottom = 0
        minWidth = 0
        setPadding(d(10), 0, d(10), 0)
        maxLines = 1
        layoutParams = LinearLayout.LayoutParams(0, d(42), 1.45f).apply { marginEnd = d(8) }
    }
    val btnSharePdf = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "📤 Share PDF" else "📤 PDF शेयर"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
        setTypeface(null, Typeface.BOLD)
        setTextColor(brandInk)
        strokeColor = ColorStateList.valueOf(brandInk)
        cornerRadius = d(10)
        insetTop = 0
        insetBottom = 0
        minWidth = 0
        setPadding(d(10), 0, d(10), 0)
        maxLines = 1
        layoutParams = LinearLayout.LayoutParams(0, d(42), 0.9f)
    }
    footer.addView(btnGenerateDownload)
    footer.addView(btnSharePdf)
    root.addView(footer)

    fun makeCardBg(selected: Boolean): GradientDrawable = GradientDrawable().apply {
        cornerRadius = d(10).toFloat()
        setColor(if (selected) softBg else cardBg)
        setStroke(d(1), if (selected) brandInk else borderCol)
    }

    fun makeTogglePill(label: String, active: Boolean, weight: Float, onClick: () -> Unit): MaterialButton =
        MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
            setTypeface(null, Typeface.BOLD)
            setTextColor(if (active) Color.WHITE else primaryInk)
            backgroundTintList = ColorStateList.valueOf(if (active) brandSolid else cardBg)
            strokeColor = ColorStateList.valueOf(if (active) brandSolid else borderCol)
            cornerRadius = d(9)
            insetTop = 0
            insetBottom = 0
            minWidth = 0
            minimumWidth = 0
            maxLines = 1
            setPadding(d(8), 0, d(8), 0)
            layoutParams = LinearLayout.LayoutParams(0, d(36), weight).apply { marginEnd = d(6) }
            setOnClickListener { onClick() }
        }

    fun addSectionHeading(label: String, badgeText: String? = null) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = d(10); bottomMargin = d(6) }
        }
        val tv = TextView(this).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
            setTypeface(null, Typeface.BOLD)
            setTextColor(secondaryInk)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        row.addView(tv)
        if (!badgeText.isNullOrBlank()) {
            val badge = TextView(this).apply {
                text = badgeText
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTypeface(null, Typeface.BOLD)
                setTextColor(brandInk)
                background = GradientDrawable().apply {
                    cornerRadius = d(99).toFloat()
                    setColor(softBg)
                }
                setPadding(d(8), d(2), d(8), d(2))
            }
            row.addView(badge)
        }
        body.addView(row)
    }

    fun renderBuilderBody() {
        val prevY = scrollView.scrollY
        body.removeAllViews()

        // 1. Content Scope
        addSectionHeading(if (isEn) "1. Content Scope" else "1. सामग्री का दायरा")
        val scopeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        }
        scopeRow.addView(makeTogglePill(if (isEn) "📚 Full Book" else "📚 पूरी पुस्तक", scopeMode == "book", 1f) {
            scopeMode = "book"
            renderBuilderBody()
        })
        scopeRow.addView(makeTogglePill(if (isEn) "📑 Unit(s)" else "📑 इकाई", scopeMode == "units", 0.9f) {
            scopeMode = "units"
            if (selectedUnitIds.isEmpty()) summary.units.firstOrNull()?.id?.let { selectedUnitIds.add(it) }
            renderBuilderBody()
        })
        scopeRow.addView(makeTogglePill(if (isEn) "🎯 Chapters" else "🎯 अध्याय", scopeMode == "custom", 1f) {
            scopeMode = "custom"
            renderBuilderBody()
        }.apply {
            (layoutParams as LinearLayout.LayoutParams).marginEnd = 0
        })
        body.addView(scopeRow)

        if (scopeMode == "units") {
            val unitBox = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = makeCardBg(false)
                setPadding(d(8), d(6), d(8), d(6))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = d(8) }
            }
            for (u in summary.units) {
                val isCheckedU = selectedUnitIds.contains(u.id)
                val uTitle = formatUnitHeading(u, isUrdu = isUrdu, useEnglish = useEnSub)
                val uRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(d(4), d(3), d(4), d(3))
                }
                val cb = CheckBox(this).apply {
                    isChecked = isCheckedU
                    buttonTintList = ColorStateList.valueOf(brandInk)
                    setOnCheckedChangeListener { _, checked ->
                        if (checked) selectedUnitIds.add(u.id) else selectedUnitIds.remove(u.id)
                        renderBuilderBody()
                    }
                }
                val lbl = TextView(this).apply {
                    text = "$uTitle (${u.chapterIds.size} ${if (isEn) "Ch" else "अध्याय"})"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(if (isCheckedU) brandInk else primaryInk)
                    setTypeface(null, if (isCheckedU) Typeface.BOLD else Typeface.NORMAL)
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    setOnClickListener { cb.isChecked = !cb.isChecked }
                }
                uRow.addView(cb)
                uRow.addView(lbl)
                unitBox.addView(uRow)
            }
            body.addView(unitBox)
        } else if (scopeMode == "custom") {
            val curPickedCh = selectedChapterIds(summary).size
            val curPickedTopics = selectedNotesTopicIds.count { it.startsWith("${summary.id}:") }
            val customCard = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = makeCardBg(true)
                setPadding(d(12), d(10), d(10), d(10))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = d(8) }
            }
            val infoTv = TextView(this).apply {
                val topicPart = if (curPickedTopics > 0) " · $curPickedTopics ${if (isEn) if (curPickedTopics == 1) "Topic" else "Topics" else "टॉपिक"}" else ""
                val chLabel = if (isEn) if (curPickedCh == 1) "Chapter" else "Chapters" else "अध्याय"
                text = "$curPickedCh $chLabel$topicPart\n$subName"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(primaryInk)
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val pickBtn = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = if (isEn) "✏️ Pick Topics" else "✏️ अध्याय चुनें"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                setTextColor(brandInk)
                strokeColor = ColorStateList.valueOf(brandInk)
                cornerRadius = d(8)
                insetTop = 0
                insetBottom = 0
                minWidth = 0
                setPadding(d(10), 0, d(10), 0)
                layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, d(34))
                setOnClickListener {
                    dialog.dismiss()
                    showSearchableChapterUnitPicker(lockedSubject = true) {
                        showCustomPdfBuilderDialog(initialScopeMode = "custom")
                    }
                }
            }
            customCard.addView(infoTv)
            customCard.addView(pickBtn)
            body.addView(customCard)
        }

        // 2. Required Sections Checklist
        val selectedSecCount = listOf(incTheory, incTables, incDiagrams, incSolved, incBoardVvi, incMcqs).count { it }
        addSectionHeading(
            if (isEn) "2. Required Sections Checklist" else "2. PDF में शामिल करने वाले भाग",
            "$selectedSecCount/6"
        )

        fun addSectionCheck(label: String, checkedNow: Boolean, indent: Boolean = false, onToggle: (Boolean) -> Unit) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = makeCardBg(checkedNow)
                setPadding(d(10), d(6), d(10), d(6))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    topMargin = d(5)
                    if (indent) marginStart = d(22)
                }
            }
            val cb = CheckBox(this).apply {
                isChecked = checkedNow
                buttonTintList = ColorStateList.valueOf(brandInk)
                setOnCheckedChangeListener { _, checked ->
                    onToggle(checked)
                    renderBuilderBody()
                }
            }
            val tv = TextView(this).apply {
                text = label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (indent) 11.6f else 12.4f)
                setTextColor(primaryInk)
                setTypeface(null, if (checkedNow) Typeface.BOLD else Typeface.NORMAL)
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                setOnClickListener { cb.isChecked = !cb.isChecked }
            }
            row.addView(cb)
            row.addView(tv)
            body.addView(row)
        }

        addSectionCheck(if (isEn) "NCERT Core Theory & Definitions" else "NCERT मुख्य थ्योरी व परिभाषाएँ", incTheory) { incTheory = it }
        addSectionCheck(if (isEn) "Key Formulas, Laws & Summary Tables" else "प्रमुख सूत्र, नियम व सारांश तालिकाएँ", incTables) { incTables = it }
        addSectionCheck(if (isEn) "Labeled SVG Diagrams" else "नामांकित SVG चित्र (Diagrams)", incDiagrams) { incDiagrams = it }
        addSectionCheck(if (isEn) "NCERT Solved Examples & In-Text Questions" else "NCERT हल उदाहरण व पाठ्यनिहित प्रश्न", incSolved) { incSolved = it }
        addSectionCheck(if (isEn) "Board VVI Short (2M) & Long (5M) Answers" else "बोर्ड VVI लघु (2M) व दीर्घ (5M) उत्तर", incBoardVvi) { incBoardVvi = it }
        addSectionCheck(if (isEn) "Chapter MCQs & PYQs" else "अध्याय वस्तुनिष्ठ (MCQs) व PYQs", incMcqs) { incMcqs = it }
        if (incMcqs) {
            addSectionCheck(
                if (isEn) "Include Answer Key at End" else "अंत में उत्तर कुंजी (Answer Key) शामिल करें",
                incAnswerKeyAtEnd,
                indent = true
            ) { incAnswerKeyAtEnd = it }
        }

        // 3. Print Layout
        addSectionHeading(if (isEn) "3. Print Layout" else "3. प्रिंट लेआउट")
        val orientRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { bottomMargin = d(6) }
        }
        orientRow.addView(makeTogglePill(if (isEn) "📄 Portrait" else "📄 पोर्ट्रेट", !orientLandscape, 1f) {
            orientLandscape = false
            renderBuilderBody()
        })
        orientRow.addView(makeTogglePill(if (isEn) "🖼️ Landscape" else "🖼️ लैंडस्केप", orientLandscape, 1f) {
            orientLandscape = true
            renderBuilderBody()
        }.apply { (layoutParams as LinearLayout.LayoutParams).marginEnd = 0 })
        body.addView(orientRow)

        val colsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { bottomMargin = d(6) }
        }
        colsRow.addView(makeTogglePill(if (isEn) "1 Column" else "1 कॉलम", colCount == 1, 1f) {
            colCount = 1
            renderBuilderBody()
        })
        colsRow.addView(makeTogglePill(if (isEn) "2 Columns" else "2 कॉलम", colCount >= 2, 1f) {
            colCount = 2
            renderBuilderBody()
        }.apply { (layoutParams as LinearLayout.LayoutParams).marginEnd = 0 })
        body.addView(colsRow)

        val inkRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        }
        inkRow.addView(makeTogglePill(if (isEn) "🎨 Full Color" else "🎨 पूर्ण रंग", !inkBw, 1f) {
            inkBw = false
            renderBuilderBody()
        })
        inkRow.addView(makeTogglePill(if (isEn) "🖨️ Ink-Saver B&W" else "🖨️ इंक-सेवर B&W", inkBw, 1f) {
            inkBw = true
            renderBuilderBody()
        }.apply { (layoutParams as LinearLayout.LayoutParams).marginEnd = 0 })
        body.addView(inkRow)

        val canExport = selectedSecCount > 0 && (scopeMode != "units" || selectedUnitIds.isNotEmpty())
        btnGenerateDownload.isEnabled = canExport
        btnGenerateDownload.alpha = if (canExport) 1f else 0.45f
        btnSharePdf.isEnabled = canExport
        btnSharePdf.alpha = if (canExport) 1f else 0.45f

        scrollView.post { scrollView.scrollY = prevY }
    }

    fun executeBuildAndExport(shareMode: Boolean) {
        val selectedSecCount = listOf(incTheory, incTables, incDiagrams, incSolved, incBoardVvi, incMcqs).count { it }
        if (selectedSecCount == 0) {
            Toast.makeText(
                this,
                if (isEn) "Select at least 1 section to build your A4 PDF." else "A4 PDF बनाने के लिए कम से कम 1 भाग चुनें।",
                Toast.LENGTH_SHORT
            ).show()
            return
        }
        when (scopeMode) {
            "book" -> {
                activeScope = ExportScope.BOOK
                customSelectedChapterIds.clear()
                selectedNotesTopicIds.clear()
                activeFocusedTopicsByChapter = emptyMap()
            }
            "units" -> {
                val unitChIds = summary.units
                    .filter { selectedUnitIds.contains(it.id) }
                    .flatMap { it.chapterIds }
                    .distinct()
                if (unitChIds.isEmpty()) {
                    Toast.makeText(this, if (isEn) "Select at least 1 unit." else "कम से कम 1 इकाई चुनें।", Toast.LENGTH_SHORT).show()
                    return
                }
                activeScope = ExportScope.CUSTOM
                customSelectedChapterIds.clear()
                customSelectedChapterIds.addAll(unitChIds)
                activeChapterId = unitChIds.first()
                selectedNotesTopicIds.clear()
                activeFocusedTopicsByChapter = emptyMap()
            }
            else -> {
                val picked = selectedChapterIds(summary)
                if (picked.size == 1) {
                    activeScope = ExportScope.SINGLE
                    activeChapterId = picked.first()
                } else if (picked.size >= summary.chapterSummaries.size) {
                    activeScope = ExportScope.BOOK
                } else {
                    activeScope = ExportScope.CUSTOM
                    customSelectedChapterIds.clear()
                    customSelectedChapterIds.addAll(picked)
                    activeChapterId = picked.first()
                }
            }
        }
        printState = printState.copy(
            includeTheory = incTheory,
            includeTables = incTables,
            includeDiagrams = incDiagrams,
            includeSolvedExamples = incSolved,
            includeVvi = incBoardVvi,
            includeShortPyqs = incBoardVvi,
            includeLongPyqs = incBoardVvi,
            includeExpected2027 = incBoardVvi,
            includeObjectivePyqs = incMcqs,
            hideAnswers = !incAnswerKeyAtEnd,
            orientation = if (orientLandscape) PageOrientation.LANDSCAPE else PageOrientation.PORTRAIT,
            columnCount = colCount,
            inkMode = if (inkBw) InkMode.PURE_BW else InkMode.FULL_COLOR
        )
        AppPreferences.savePrintState(this, printState)
        dialog.dismiss()
        openNotesReaderForCurrentSelection()
        runWhenNotesReady {
            val safeName = buildExportFileName()
            if (shareMode) {
                PdfExportHelper.shareWebViewPdf(
                    hostActivity,
                    binding.notesReaderStage.notesWebView,
                    safeName,
                    printState.isLandscape,
                    { err -> showActionError(err) }
                )
            } else {
                PdfExportHelper.downloadWebViewPdfSilently(
                    hostActivity,
                    binding.notesReaderStage.notesWebView,
                    safeName,
                    printState.isLandscape,
                    { savedPath ->
                        Toast.makeText(hostActivity, "✓ Saved: $savedPath", Toast.LENGTH_LONG).show()
                    },
                    { err -> showActionError(err) }
                )
            }
        }
    }

    setSafeClickListener(btnGenerateDownload, "Generate and download custom A4 PDF") {
        executeBuildAndExport(shareMode = false)
    }
    setSafeClickListener(btnSharePdf, "Share custom A4 PDF") {
        executeBuildAndExport(shareMode = true)
    }

    renderBuilderBody()
    dialog.setContentView(root)
    dialog.show()
}


internal fun MainActivity.showSearchableChapterUnitPicker(
    lockedSubject: Boolean = false,
    onApplyForPdf: (() -> Unit)? = null
) {
    val visible = visibleSubjectSummaries()
    if (visible.isEmpty()) return
    var workingSummary = activeSubjectSummary ?: visible.first()
    val workingSelection = linkedSetOf<Int>()
    workingSelection.addAll(selectedChapterIds(workingSummary))
    val workingTopics = linkedSetOf<String>()
    if (workingSummary.id == activeSubjectSummary?.id) {
        val prefix = "${workingSummary.id}:"
        workingTopics.addAll(selectedNotesTopicIds.filter { it.startsWith(prefix) })
    }
    val sheetExpandedUnits = linkedSetOf<String>()
    val sheetExpandedTopicChapters = linkedSetOf<Int>()
    if (activeUnitId.isNotBlank()) sheetExpandedUnits.add(activeUnitId)
    else workingSummary.units.firstOrNull()?.id?.let { sheetExpandedUnits.add(it) }

    val dialog = BottomSheetDialog(this)
    val pBind = DialogSearchablePickerBinding.inflate(layoutInflater)
    dialog.setContentView(pBind.root)

    val dark = AppPreferences.isDarkThemeActive(this)
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val panelBg = if (dark) Color.BLACK else Color.WHITE
    val inputBg = if (dark) Color.parseColor("#111315") else ContextCompat.getColor(this, R.color.surface_light_alt)
    val primaryInk = if (dark) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary_light)
    val secondaryInk = if (dark) Color.parseColor("#9CA3AF") else ContextCompat.getColor(this, R.color.text_secondary_light)
    val brandInk = if (dark) Color.parseColor("#5EEAD4") else ContextCompat.getColor(this, R.color.brand_topbar)
    val brandSolid = if (dark) Color.parseColor("#0F4C5C") else ContextCompat.getColor(this, R.color.brand_topbar)
    val borderCol = if (dark) Color.parseColor("#222222") else ContextCompat.getColor(this, R.color.border_light)
    val highlightBg = if (dark) Color.parseColor("#0B262B") else Color.parseColor("#E6F2F5")

    pBind.pickerRoot.setBackgroundColor(panelBg)
    pBind.tvPickerTitle.setTextColor(primaryInk)
    pBind.btnClosePicker.setTextColor(secondaryInk)
    pBind.etPickerSearch.setBackgroundColor(inputBg)
    pBind.etPickerSearch.setTextColor(primaryInk)
    pBind.etPickerSearch.setHintTextColor(secondaryInk)
    pBind.pickerFooterDivider.setBackgroundColor(borderCol)
    pBind.tvPickerSelectionSummary.setTextColor(secondaryInk)
    pBind.btnPickerSelectAll.setTextColor(brandInk)
    pBind.btnPickerSelectAll.strokeColor = ColorStateList.valueOf(brandInk)
    pBind.btnPickerApply.backgroundTintList = ColorStateList.valueOf(brandSolid)
    setSafeClickListener(pBind.btnClosePicker, "Close chapter selector") { dialog.dismiss() }

    val dp = resources.displayMetrics.density
    val padH = (8 * dp).roundToInt()

    pBind.pickerLockedSubjectBar.background = GradientDrawable().apply {
        cornerRadius = (10 * dp)
        setColor(inputBg)
        setStroke((1 * dp).roundToInt(), borderCol)
    }
    pBind.tvPickerLockedSubName.setTextColor(primaryInk)
    pBind.tvPickerLiveTopicsPill.setTextColor(brandInk)
    pBind.tvPickerLiveTopicsPill.background = GradientDrawable().apply {
        cornerRadius = (99 * dp)
        setColor(highlightBg)
        setStroke((1 * dp).roundToInt(), brandInk)
    }

    fun updateSummaryBar() {
        val total = workingSummary.chapterSummaries.size
        val selectedCount = workingSelection.size
        var effectiveTopicsCount = 0
        for (cid in workingSelection) {
            val chTopics = getTopicsForChapter(workingSummary.id, cid)
            val pickedInCh = chTopics.count { workingTopics.contains(it.optString("id")) }
            effectiveTopicsCount += if (pickedInCh > 0) pickedInCh else maxOf(1, chTopics.size)
        }
        pBind.tvPickerLiveTopicsPill.text = if (isEn) {
            "$effectiveTopicsCount Topics Selected"
        } else {
            "$effectiveTopicsCount टॉपिक चुने गए"
        }
        pBind.tvPickerSelectionSummary.text = if (isEn) {
            "$selectedCount / $total ch · $effectiveTopicsCount topics"
        } else {
            "$selectedCount / $total अध्याय · $effectiveTopicsCount टॉपिक"
        }
        pBind.btnPickerApply.text = when {
            onApplyForPdf != null -> if (isEn) "✓ Use in PDF Builder ($selectedCount)" else "✓ PDF में लागू ($selectedCount)"
            lockedSubject -> if (isEn) "📖 Start Focused Reading" else "📖 फोकस्ड रीडिंग शुरू करें"
            else -> if (isEn) "Open ($selectedCount)" else "खोलें ($selectedCount)"
        }
        pBind.btnPickerSelectAll.text = if (selectedCount >= total && total > 0) {
            if (isEn) "Clear" else "साफ़ करें"
        } else {
            if (isEn) "Full Book" else "पूरी पुस्तक"
        }
    }

    fun buildFocusedTopicsMapForSelection(summary: SubjectSummaryModel, chIds: Set<Int>, topicIds: Set<String>, useEn: Boolean): Map<Int, List<String>> {
        if (topicIds.isEmpty()) return emptyMap()
        val out = LinkedHashMap<Int, List<String>>()
        for (chId in chIds) {
            val topics = getTopicsForChapter(summary.id, chId)
            val matched = topics.mapNotNull { t ->
                val tid = t.optString("id")
                if (tid !in topicIds) return@mapNotNull null
                val code = t.optString("code")
                val title = if (useEn) t.optString("titleEn").ifBlank { t.optString("titleHi") }
                else t.optString("titleHi").ifBlank { t.optString("titleEn") }
                if (code.isNotBlank()) "$code $title" else title
            }
            if (matched.isNotEmpty()) out[chId] = matched
        }
        return out
    }

    fun appendChapterAndTopicsRows(
        ch: ChapterSummaryModel,
        query: String,
        isUrdu: Boolean,
        useEnglish: Boolean,
        indentDp: Int,
        rerender: () -> Unit
    ) {
        val isCheckedNow = workingSelection.contains(ch.id)
        val chTopics = getTopicsForChapter(workingSummary.id, ch.id)
        val matchingTopics = if (query.isEmpty()) chTopics else chTopics.filter { t ->
            t.optString("titleHi").lowercase().contains(query) ||
                t.optString("titleEn").lowercase().contains(query) ||
                t.optString("code").lowercase().contains(query)
        }
        val selectedTopicsForCh = chTopics.count { workingTopics.contains(it.optString("id")) }
        val isTopicsExpanded = sheetExpandedTopicChapters.contains(ch.id) || (query.isNotEmpty() && matchingTopics.isNotEmpty())

        val chRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((indentDp * dp).roundToInt(), (5 * dp).roundToInt(), padH, (5 * dp).roundToInt())
            setBackgroundColor(if (isCheckedNow) highlightBg else Color.TRANSPARENT)
        }
        val chCb = CheckBox(this).apply {
            isChecked = isCheckedNow
            buttonTintList = ColorStateList.valueOf(brandInk)
            setOnCheckedChangeListener { _, checked ->
                if (checked) {
                    workingSelection.add(ch.id)
                } else {
                    workingSelection.remove(ch.id)
                    chTopics.forEach { workingTopics.remove(it.optString("id")) }
                }
                updateSummaryBar()
                rerender()
            }
        }
        val chText = TextView(this).apply {
            text = formatChapterTitleLabel(
                chapterId = ch.id,
                titleHindi = ch.titleHindi,
                titleEnglish = ch.titleEnglish,
                isUrdu = isUrdu,
                useEnglish = useEnglish
            )
            layoutDirection = if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(if (isCheckedNow) brandInk else primaryInk)
            setTypeface(null, if (isCheckedNow) Typeface.BOLD else Typeface.NORMAL)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener {
                runUiSafely("Select chapter") {
                    activeSubjectSummary = workingSummary
                    activeChapterId = ch.id
                    activeUnitId = ch.unitId
                    activeScope = ExportScope.SINGLE
                    customSelectedChapterIds.clear()
                    val chTopicIdSet = chTopics.map { it.optString("id") }.toSet()
                    val keptTopics = workingTopics.filterTo(linkedSetOf()) { it in chTopicIdSet }
                    selectedNotesTopicIds.clear()
                    selectedNotesTopicIds.addAll(keptTopics)
                    activeFocusedTopicsByChapter = buildFocusedTopicsMapForSelection(
                        workingSummary,
                        setOf(ch.id),
                        selectedNotesTopicIds,
                        useEnglish
                    )
                    openNotesReaderForCurrentSelection()
                    dialog.dismiss()
                }
            }
        }
        chRow.addView(chCb)
        chRow.addView(chText)

        if (chTopics.isNotEmpty()) {
            val topicToggle = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = if (selectedTopicsForCh > 0) {
                    "${if (isTopicsExpanded) "▾" else "▸"} 🎯$selectedTopicsForCh"
                } else {
                    "${if (isTopicsExpanded) "▾" else "▸"} ${if (useEnglish) "Topics" else "टॉपिक"}(${chTopics.size})"
                }
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTextColor(if (selectedTopicsForCh > 0) brandInk else secondaryInk)
                strokeColor = ColorStateList.valueOf(if (selectedTopicsForCh > 0) brandInk else borderCol)
                cornerRadius = (8 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                minWidth = 0
                minimumWidth = 0
                val pHBtn = (7 * dp).roundToInt()
                setPadding(pHBtn, 0, pHBtn, 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    (28 * dp).roundToInt()
                ).apply { marginStart = (4 * dp).roundToInt() }
                setOnClickListener {
                    if (sheetExpandedTopicChapters.contains(ch.id)) sheetExpandedTopicChapters.remove(ch.id)
                    else sheetExpandedTopicChapters.add(ch.id)
                    rerender()
                }
            }
            chRow.addView(topicToggle)
        }
        pBind.pickerItemsContainer.addView(chRow)

        if (isTopicsExpanded && chTopics.isNotEmpty()) {
            val topicsToShow = if (matchingTopics.isNotEmpty()) matchingTopics else chTopics
            for (t in topicsToShow) {
                val tid = t.optString("id")
                val code = t.optString("code")
                val tTitle = if (useEnglish) t.optString("titleEn").ifBlank { t.optString("titleHi") }
                else t.optString("titleHi").ifBlank { t.optString("titleEn") }
                val tChecked = workingTopics.contains(tid)
                val tRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(((indentDp + 20) * dp).roundToInt(), (2 * dp).roundToInt(), padH, (2 * dp).roundToInt())
                    setBackgroundColor(if (tChecked) highlightBg else Color.TRANSPARENT)
                }
                val tCb = CheckBox(this).apply {
                    isChecked = tChecked
                    buttonTintList = ColorStateList.valueOf(brandInk)
                    scaleX = 0.88f
                    scaleY = 0.88f
                    setOnCheckedChangeListener { _, checked ->
                        if (checked) {
                            workingTopics.add(tid)
                            workingSelection.add(ch.id)
                        } else {
                            workingTopics.remove(tid)
                        }
                        updateSummaryBar()
                        rerender()
                    }
                }
                val tLabel = TextView(this).apply {
                    text = if (code.isNotBlank()) "$code $tTitle" else tTitle
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(if (tChecked) brandInk else secondaryInk)
                    setTypeface(null, if (tChecked) Typeface.BOLD else Typeface.NORMAL)
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    setOnClickListener { tCb.isChecked = !tCb.isChecked }
                }
                tRow.addView(tCb)
                tRow.addView(tLabel)
                pBind.pickerItemsContainer.addView(tRow)
            }
        }
    }

    fun renderPickerItems(rawQuery: String) {
        val prevScrollY = pBind.pickerItemsScroll.scrollY
        val query = rawQuery.trim().lowercase()
        val isUrdu = workingSummary.id == "urdu"
        val useEnglish = !isUrdu &&
            (workingSummary.id == "english" || (isEn && AppPreferences.supportsMediumToggle(workingSummary.id)))
        val lockedTitleName = when {
            isUrdu -> workingSummary.nameHindi
            useEnglish -> workingSummary.nameEnglish
            else -> workingSummary.nameHindi
        }
        pBind.tvPickerLockedSubName.text = lockedTitleName
        pBind.tvPickerTitle.text = when {
            onApplyForPdf != null -> "$lockedTitleName — ${if (isEn) "Select Chapters / Topics for PDF" else "PDF हेतु अध्याय / टॉपिक चुनें"}"
            lockedSubject -> "$lockedTitleName — ${if (isEn) "Custom Study" else "कस्टम अध्ययन"}"
            isUrdu -> "${workingSummary.nameHindi} — ابواب، اسباق اور موضوعات"
            useEnglish -> "${workingSummary.nameEnglish} — Units, Chapters & Topics"
            else -> "${workingSummary.nameHindi} — इकाई, अध्याय व NCERT टॉपिक"
        }
        pBind.etPickerSearch.hint = when {
            isUrdu -> "🔍 سبق، باب یا موضوع تلاش کریں..."
            useEnglish -> "🔍 Filter units, chapters, or NCERT topics..."
            else -> "🔍 इकाई, अध्याय या NCERT टॉपिक खोजें..."
        }
        pBind.pickerItemsContainer.removeAllViews()

        val chapters = workingSummary.chapterSummaries
        if (workingSummary.units.isNotEmpty()) {
            for (unit in workingSummary.units) {
                val unitChapters = chapters.filter { ch ->
                    if (!unit.chapterIds.contains(ch.id)) return@filter false
                    if (query.isEmpty()) return@filter true
                    val topicMatch = getTopicsForChapter(workingSummary.id, ch.id).any { t ->
                        t.optString("titleHi").lowercase().contains(query) ||
                            t.optString("titleEn").lowercase().contains(query) ||
                            t.optString("code").lowercase().contains(query)
                    }
                    topicMatch ||
                        ch.titleHindi.lowercase().contains(query) ||
                        ch.titleEnglish.lowercase().contains(query) ||
                        unit.titleHindi.lowercase().contains(query) ||
                        unit.titleEnglish.lowercase().contains(query) ||
                        "ch ${ch.id}".contains(query) ||
                        "${ch.id}".contains(query)
                }
                if (query.isNotEmpty() && unitChapters.isEmpty()) continue

                val allUnitIds = unit.chapterIds.filter { id -> chapters.any { it.id == id } }
                val allUnitSelected = allUnitIds.isNotEmpty() && allUnitIds.all { workingSelection.contains(it) }
                val isUnitExpanded = query.isNotEmpty() || sheetExpandedUnits.contains(unit.id)

                val unitRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(padH, (8 * dp).roundToInt(), padH, (8 * dp).roundToInt())
                    setBackgroundColor(if (allUnitSelected) highlightBg else Color.TRANSPARENT)
                }

                val unitCb = CheckBox(this).apply {
                    isChecked = allUnitSelected
                    buttonTintList = ColorStateList.valueOf(brandInk)
                    setOnCheckedChangeListener { _, checked ->
                        if (checked) {
                            workingSelection.addAll(allUnitIds)
                        } else {
                            workingSelection.removeAll(allUnitIds.toSet())
                            allUnitIds.forEach { cid ->
                                getTopicsForChapter(workingSummary.id, cid).forEach {
                                    workingTopics.remove(it.optString("id"))
                                }
                            }
                        }
                        updateSummaryBar()
                        renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                    }
                }

                val unitLabel = TextView(this).apply {
                    val heading = formatUnitHeading(unit, isUrdu = isUrdu, useEnglish = useEnglish)
                    text = if (isUrdu) {
                        "${if (isUnitExpanded) "▾" else "▸"} $heading (${unit.bsebWeightage})"
                    } else {
                        "${if (isUnitExpanded) "▾" else "▸"} $heading"
                    }
                    layoutDirection = if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTypeface(null, Typeface.BOLD)
                    setTextColor(brandInk)
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    setOnClickListener {
                        if (sheetExpandedUnits.contains(unit.id)) sheetExpandedUnits.remove(unit.id)
                        else sheetExpandedUnits.add(unit.id)
                        renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                    }
                }

                unitRow.addView(unitCb)
                unitRow.addView(unitLabel)
                pBind.pickerItemsContainer.addView(unitRow)

                if (isUnitExpanded) {
                    for (ch in unitChapters) {
                        appendChapterAndTopicsRows(ch, query, isUrdu, useEnglish, 20) {
                            renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                        }
                    }
                }
            }
        } else {
            for (ch in chapters) {
                val topicMatch = query.isNotEmpty() && getTopicsForChapter(workingSummary.id, ch.id).any { t ->
                    t.optString("titleHi").lowercase().contains(query) ||
                        t.optString("titleEn").lowercase().contains(query) ||
                        t.optString("code").lowercase().contains(query)
                }
                if (query.isNotEmpty() && !topicMatch && !ch.titleHindi.lowercase().contains(query) && !ch.titleEnglish.lowercase().contains(query)) {
                    continue
                }
                appendChapterAndTopicsRows(ch, query, isUrdu, useEnglish, 8) {
                    renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                }
            }
        }

        if (pBind.pickerItemsContainer.childCount == 0) {
            val empty = TextView(this).apply {
                text = if (isUrdu) "کوئی سبق نہیں ملا" else if (isEn) "No matching chapters or topics" else "कोई अध्याय या टॉपिक नहीं मिला"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setPadding(padH, padH, padH, padH)
            }
            pBind.pickerItemsContainer.addView(empty)
        }
        updateSummaryBar()
        if (prevScrollY > 0) {
            pBind.pickerItemsScroll.post { pBind.pickerItemsScroll.scrollY = prevScrollY }
        }
    }

    fun renderSubjectChips() {
        pBind.pickerSubjectChipsRow.removeAllViews()
        for (sub in visible) {
            val selected = sub.id == workingSummary.id
            val chip = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = when {
                    sub.id == "urdu" -> if (isEn) "Urdu" else "उर्दू"
                    isEn -> sub.nameEnglish
                    else -> sub.nameHindi
                }
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(if (selected) Color.WHITE else primaryInk)
                backgroundTintList = ColorStateList.valueOf(if (selected) brandSolid else inputBg)
                strokeColor = ColorStateList.valueOf(if (selected) brandSolid else borderCol)
                cornerRadius = (16 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                minWidth = 0
                minimumWidth = 0
                val pH = (11 * dp).roundToInt()
                setPadding(pH, 0, pH, 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    (32 * dp).roundToInt()
                ).apply { marginEnd = (6 * dp).roundToInt() }
                setOnClickListener {
                    if (sub.id != workingSummary.id) {
                        workingSummary = sub
                        workingSelection.clear()
                        workingTopics.clear()
                        sheetExpandedTopicChapters.clear()
                        sub.chapterSummaries.firstOrNull()?.id?.let { workingSelection.add(it) }
                        sheetExpandedUnits.clear()
                        sub.units.firstOrNull()?.id?.let { sheetExpandedUnits.add(it) }
                        renderSubjectChips()
                        renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
                    }
                }
            }
            pBind.pickerSubjectChipsRow.addView(chip)
        }
    }

    setSafeClickListener(pBind.btnPickerSelectAll, "Select all or clear") {
        val allIds = workingSummary.chapterSummaries.map { it.id }
        if (workingSelection.size >= allIds.size && allIds.isNotEmpty()) {
            workingSelection.clear()
            workingTopics.clear()
        } else {
            workingSelection.clear()
            workingSelection.addAll(allIds)
        }
        renderPickerItems(pBind.etPickerSearch.text?.toString().orEmpty())
    }

    setSafeClickListener(pBind.btnPickerApply, "Apply chapter selection") {
        if (workingSelection.isEmpty()) {
            Toast.makeText(
                this,
                if (isEn) "Select at least one chapter." else "कम से कम एक अध्याय चुनें।",
                Toast.LENGTH_SHORT
            ).show()
            return@setSafeClickListener
        }
        activeSubjectSummary = workingSummary
        val allIds = workingSummary.chapterSummaries.map { it.id }
        when {
            workingSelection.size == 1 -> {
                val onlyId = workingSelection.first()
                val chSummary = workingSummary.chapterSummaries.firstOrNull { it.id == onlyId }
                activeScope = ExportScope.SINGLE
                activeChapterId = onlyId
                activeUnitId = chSummary?.unitId.orEmpty()
                customSelectedChapterIds.clear()
            }
            workingSelection.size >= allIds.size -> {
                activeScope = ExportScope.BOOK
                activeChapterId = allIds.firstOrNull() ?: 1
                customSelectedChapterIds.clear()
            }
            else -> {
                activeScope = ExportScope.CUSTOM
                customSelectedChapterIds.clear()
                customSelectedChapterIds.addAll(workingSelection)
                activeChapterId = workingSelection.first()
            }
        }
        val useEnglish = workingSummary.id != "urdu" &&
            (workingSummary.id == "english" || (isEn && AppPreferences.supportsMediumToggle(workingSummary.id)))
        selectedNotesTopicIds.clear()
        selectedNotesTopicIds.addAll(workingTopics)
        activeFocusedTopicsByChapter = buildFocusedTopicsMapForSelection(
            workingSummary,
            workingSelection,
            selectedNotesTopicIds,
            useEnglish
        )
        dialog.dismiss()
        if (onApplyForPdf != null) {
            onApplyForPdf.invoke()
        } else {
            openNotesReaderForCurrentSelection()
        }
    }

    if (lockedSubject) {
        pBind.pickerSubjectChipsScroll.visibility = View.GONE
        pBind.pickerLockedSubjectBar.visibility = View.VISIBLE
    } else {
        pBind.pickerLockedSubjectBar.visibility = View.GONE
        pBind.pickerSubjectChipsScroll.visibility = View.VISIBLE
        renderSubjectChips()
    }
    renderPickerItems("")
    pBind.etPickerSearch.addTextChangedListener(object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
            renderPickerItems(s?.toString().orEmpty())
        }
        override fun afterTextChanged(s: Editable?) = Unit
    })

    dialog.show()
}


