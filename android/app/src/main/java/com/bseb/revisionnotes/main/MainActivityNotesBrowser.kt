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


internal fun MainActivity.renderNotesSubjectsLanding() {
    val container = binding.notesSubjectsLanding.notesSubjectsGrid
    container.removeAllViews()
    val visible = visibleSubjectSummaries()
    if (visible.isEmpty()) return

    val pal = resolveNativeThemePalette()
    val dark = AppPreferences.isDarkThemeActive(this)
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val cardBg = pal.panelBg
    val cardStroke = pal.borderColor
    val primaryInk = pal.primaryInk
    val secondaryInk = pal.secondaryInk
    val accentInk = pal.accentColor
    val badgeBg = if (dark) Color.argb(38, Color.red(pal.accentColor), Color.green(pal.accentColor), Color.blue(pal.accentColor)) else Color.argb(24, Color.red(pal.brandSolid), Color.green(pal.brandSolid), Color.blue(pal.brandSolid))

    val dp = resources.displayMetrics.density
    val gap = (10 * dp).roundToInt()

    var i = 0
    while (i < visible.size) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            isBaselineAligned = false
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = gap }
        }

        for (col in 0..1) {
            val sub = visible.getOrNull(i + col)
            if (sub == null) {
                val spacer = View(this).apply {
                    layoutParams = LinearLayout.LayoutParams(0, 1, 1f).apply {
                        if (col == 1) marginStart = gap
                    }
                }
                row.addView(spacer)
                continue
            }

            val card = MaterialCardView(this).apply {
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f).apply {
                    if (col == 1) marginStart = gap
                }
                radius = 14 * dp
                cardElevation = 1.5f * dp
                strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                setCardBackgroundColor(cardBg)
                strokeColor = cardStroke
                isClickable = true
                isFocusable = true
                setOnClickListener {
                    runUiSafely("Open subject units") {
                        openSubjectUnitsBrowser(sub)
                    }
                }
            }

            val inner = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                val pad = (13 * dp).roundToInt()
                setPadding(pad, pad, pad, pad)
            }

            val codePill = TextView(this).apply {
                text = sub.shortCode
                setTextColor(accentInk)
                background = GradientDrawable().apply {
                    shape = GradientDrawable.RECTANGLE
                    cornerRadius = 999f * dp
                    setColor(badgeBg)
                }
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTypeface(null, Typeface.BOLD)
                setPadding((8 * dp).roundToInt(), (3 * dp).roundToInt(), (8 * dp).roundToInt(), (3 * dp).roundToInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
            }

            val isUrdu = (AppPreferences.baseSubjectIdOf(sub.id) == "urdu")
            val titleView = TextView(this).apply {
                text = when {
                    isUrdu -> if (isEn) "Urdu" else "उर्दू"
                    isEn -> sub.nameEnglish
                    else -> sub.nameHindi
                }
                setTextColor(primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                setTypeface(null, Typeface.BOLD)
                maxLines = 2
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (8 * dp).roundToInt() }
            }

            val metaView = TextView(this).apply {
                val unitCount = sub.units.size
                val chCount = sub.chapterSummaries.size
                text = if (isEn) {
                    val unitWord = if (unitCount == 1) "Unit" else "Units"
                    val chWord = if (chCount == 1) "Chapter" else "Chapters"
                    "$unitCount $unitWord · $chCount $chWord"
                } else {
                    val unitWord = if (unitCount == 1) "इकाई" else "इकाइयाँ"
                    "$unitCount $unitWord · $chCount अध्याय"
                }
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (4 * dp).roundToInt() }
            }

            val completedCount = AppPreferences.getCompletedChapterCountForSubject(
                this,
                sub.id,
                sub.chapterSummaries.map { it.id }.toSet()
            )
            val marksView = TextView(this).apply {
                val completeText = when {
                    completedCount <= 0 -> sub.totalMarksLabel
                    isUrdu -> "✓ $completedCount/${sub.chapterSummaries.size} مکمل"
                    isEn -> "✓ $completedCount/${sub.chapterSummaries.size} Complete"
                    else -> "✓ $completedCount/${sub.chapterSummaries.size} पूर्ण"
                }
                text = completeText
                setTextColor(
                    if (completedCount > 0) {
                        if (dark) Color.parseColor("#34D399") else Color.parseColor("#059669")
                    } else {
                        accentInk
                    }
                )
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTypeface(null, Typeface.BOLD)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (4 * dp).roundToInt() }
            }

            inner.addView(codePill)
            inner.addView(titleView)
            inner.addView(metaView)
            inner.addView(marksView)
            card.addView(inner)
            row.addView(card)
        }
        container.addView(row)
        i += 2
    }
}


internal fun formatUnitHeading(unit: UnitModel, isUrdu: Boolean, useEnglish: Boolean): String {
    val rawRoman = unit.roman.trim()
    if (isUrdu) {
        return if (rawRoman.isNotBlank()) "$rawRoman: ${unit.titleHindi}" else unit.titleHindi
    }
    if (useEnglish) {
        val title = unit.titleEnglish.ifBlank { unit.titleHindi }
        val normalizedRoman = when {
            rawRoman.isEmpty() -> ""
            rawRoman.startsWith("इकाई ") -> "Unit ${rawRoman.removePrefix("इकाई ").trim()}"
            rawRoman.startsWith("इकाई") -> "Unit ${rawRoman.removePrefix("इकाई").trim()}"
            rawRoman.startsWith("Unit", ignoreCase = true) ||
                rawRoman.startsWith("Section", ignoreCase = true) ||
                rawRoman.startsWith("Part", ignoreCase = true) ||
                rawRoman.startsWith("भाग") ||
                rawRoman.startsWith("खंड") -> rawRoman
            else -> "Unit $rawRoman"
        }
        return if (normalizedRoman.isNotBlank()) "$normalizedRoman: $title" else title
    }
    val normalizedRomanHi = when {
        rawRoman.isEmpty() -> ""
        rawRoman.startsWith("इकाई") ||
            rawRoman.startsWith("भाग") ||
            rawRoman.startsWith("खंड") ||
            rawRoman.startsWith("Unit", ignoreCase = true) ||
            rawRoman.startsWith("Section", ignoreCase = true) -> rawRoman
        else -> "इकाई $rawRoman"
    }
    return if (normalizedRomanHi.isNotBlank()) "$normalizedRomanHi: ${unit.titleHindi}" else unit.titleHindi
}


internal fun stripChapterNumberPrefix(chapterId: Int, title: String): String {
    val trimmed = title.trim()
    val prefix = "$chapterId."
    return if (trimmed.startsWith(prefix)) trimmed.removePrefix(prefix).trimStart() else trimmed
}


internal fun formatChapterTitleLabel(
    chapterId: Int,
    titleHindi: String,
    titleEnglish: String,
    isUrdu: Boolean,
    useEnglish: Boolean
): String = when {
    isUrdu -> "سبق $chapterId. ${stripChapterNumberPrefix(chapterId, titleHindi)}"
    useEnglish -> "Ch $chapterId. ${stripChapterNumberPrefix(chapterId, titleEnglish.ifBlank { titleHindi })}"
    else -> "अध्याय $chapterId. ${stripChapterNumberPrefix(chapterId, titleHindi)}"
}


internal fun MainActivity.openSubjectUnitsBrowser(summary: SubjectSummaryModel) {
    if (activeSubjectSummary?.id != summary.id || notesUnitBodyCacheSubjectId != summary.id) {
        notesUnitBodyCache.clear()
        notesUnitBodyCacheSubjectId = summary.id
    }
    activeSubjectSummary = summary
    if (activeSubject?.id != summary.id) {
        activeSubject = summary.toFullModel(emptyList())
    }
    customSelectedChapterIds.clear()
    selectedNotesTopicIds.clear()
    activeFocusedTopicsByChapter = emptyMap()
    showNotesLevel(NotesLevel.UNITS)
}


internal fun MainActivity.renderNotesUnitsBrowser() {
    val summary = activeSubjectSummary ?: return
    if (notesUnitBodyCacheSubjectId != summary.id) {
        notesUnitBodyCache.clear()
        notesUnitBodyCacheSubjectId = summary.id
    }
    notesBrowserDebugViewBuildCount = 0
    val container = binding.notesUnitsBrowser.notesUnitsContainer
    container.removeAllViews()

    val dark = AppPreferences.isDarkThemeActive(this)
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val isUrdu = (AppPreferences.baseSubjectIdOf(summary.id) == "urdu")
    val useEnglish = !isUrdu && (summary.id == "english" || (isEn && AppPreferences.supportsMediumToggle(summary.id)))

    binding.notesUnitsBrowser.tvNotesUnitsSubjectTitle.text = when {
        isUrdu -> if (isEn) "Urdu" else "उर्दू"
        useEnglish -> summary.nameEnglish
        else -> summary.nameHindi
    }

    val cardBg = if (dark) Color.parseColor("#0B0C0E") else Color.WHITE
    val cardStroke = if (dark) Color.parseColor("#222222") else ContextCompat.getColor(this, R.color.border_light)
    val dividerCol = if (dark) Color.parseColor("#1F2937") else ContextCompat.getColor(this, R.color.border_light)
    val primaryInk = if (dark) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary_light)
    val secondaryInk = if (dark) Color.parseColor("#9CA3AF") else ContextCompat.getColor(this, R.color.text_secondary_light)
    val accentInk = if (dark) Color.parseColor("#5EEAD4") else ContextCompat.getColor(this, R.color.brand_topbar)
    val accentSoftBg = if (dark) Color.parseColor("#072227") else Color.parseColor("#E8F3F6")
    val bodySurfaceBg = if (dark) Color.parseColor("#050608") else Color.parseColor("#F5F7F9")

    val dp = resources.displayMetrics.density

    if (summary.units.isNotEmpty()) {
        // Unit Header Row (toggleable accordion; defaults to first unit expanded)
        val savedExpanded = AppPreferences.getExpandedNotesUnits(this, summary.id)
        val expandedUnitIds = (savedExpanded ?: setOfNotNull(summary.units.firstOrNull()?.id)).toMutableSet()

        for (unit in summary.units) {
            val unitChapters = summary.chapterSummaries.filter { unit.chapterIds.contains(it.id) }

            val unitCard = MaterialCardView(this).apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (10 * dp).roundToInt() }
                radius = 14 * dp
                cardElevation = 0f
                strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                setCardBackgroundColor(cardBg)
                strokeColor = cardStroke
            }

            val cardBody = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
            }

            var isExpanded = expandedUnitIds.contains(unit.id)

            val headerRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                isClickable = true
                isFocusable = true
                val padH = (16 * dp).roundToInt()
                val padV = (14 * dp).roundToInt()
                setPadding(padH, padV, padH, padV)
            }

            val textCol = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }

            val unitTitle = TextView(this).apply {
                text = formatUnitHeading(unit, isUrdu = isUrdu, useEnglish = useEnglish)
                layoutDirection = if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
                setTextColor(primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                setTypeface(null, Typeface.BOLD)
            }

            val unitDoneCount = unitChapters.count { AppPreferences.isChapterCompleted(this, summary.id, it.id) }
            val unitPct = if (unitChapters.isNotEmpty()) ((unitDoneCount * 100) / unitChapters.size) else 0
            val unitMeta = TextView(this).apply {
                val progTag = when {
                    isUrdu -> " · ✓ $unitDoneCount/${unitChapters.size} ($unitPct%)"
                    useEnglish -> " · $unitDoneCount/${unitChapters.size} done ($unitPct%)"
                    else -> " · $unitDoneCount/${unitChapters.size} पूर्ण ($unitPct%)"
                }
                text = if (useEnglish) {
                    val chWord = if (unitChapters.size == 1) "Chapter" else "Chapters"
                    "${unitChapters.size} $chWord · ${unit.bsebWeightage}$progTag"
                } else {
                    "${unitChapters.size} अध्याय · ${unit.bsebWeightage}$progTag"
                }
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.6f)
                setPadding(0, (3 * dp).roundToInt(), 0, 0)
            }

            textCol.addView(unitTitle)
            textCol.addView(unitMeta)

            val chevronView = TextView(this).apply {
                text = if (isExpanded) "▲" else "▼"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTypeface(null, Typeface.BOLD)
                setPadding((10 * dp).roundToInt(), 0, 0, 0)
            }

            headerRow.addView(textCol)
            headerRow.addView(chevronView)
            cardBody.addView(headerRow)

            val divider = View(this).apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    (1 * dp).roundToInt().coerceAtLeast(1)
                )
                setBackgroundColor(dividerCol)
                visibility = if (isExpanded) View.VISIBLE else View.GONE
            }
            cardBody.addView(divider)

            val cachedBody = notesUnitBodyCache[unit.id]
            val expandedBody = if (cachedBody != null) {
                (cachedBody.parent as? android.view.ViewGroup)?.removeView(cachedBody)
                cachedBody.apply {
                    visibility = if (isExpanded) View.VISIBLE else View.GONE
                }
            } else {
                LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setBackgroundColor(bodySurfaceBg)
                    val pH = (12 * dp).roundToInt()
                    val pV = (12 * dp).roundToInt()
                    setPadding(pH, pV, pH, pV)
                    visibility = if (isExpanded) View.VISIBLE else View.GONE
                }
            }
            notesBrowserDebugViewBuildCount += if (cachedBody != null) 8 else 9

            var bodyBuilt = cachedBody != null
            fun ensureExpandedBodyBuilt() {
                if (bodyBuilt) return
                bodyBuilt = true
                notesUnitBodyCache[unit.id] = expandedBody
                notesBrowserDebugViewBuildCount += 2 // fullUnitRow + btnFullUnit

            // Right-aligned 📖 Full Unit pill inside unit body
            val fullUnitRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.END
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (10 * dp).roundToInt() }
            }
            val btnFullUnit = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = if (useEnglish) "📖 Full Unit" else "📖 पूरी इकाई"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                setTextColor(accentInk)
                backgroundTintList = ColorStateList.valueOf(accentSoftBg)
                strokeColor = ColorStateList.valueOf(accentInk)
                cornerRadius = (20 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                minWidth = 0
                minimumWidth = 0
                val pH = (13 * dp).roundToInt()
                setPadding(pH, 0, pH, 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    (36 * dp).roundToInt()
                )
                setOnClickListener {
                    runUiSafely("Open unit notes") {
                        activeScope = ExportScope.UNIT
                        activeUnitId = unit.id
                        activeChapterId = unitChapters.firstOrNull()?.id ?: activeChapterId
                        openNotesReaderForCurrentSelection()
                    }
                }
            }
            fullUnitRow.addView(btnFullUnit)
            expandedBody.addView(fullUnitRow)

            val completeInk = if (dark) Color.parseColor("#34D399") else Color.parseColor("#047857")
            val completeBadgeBg = if (dark) Color.parseColor("#064E3B") else Color.parseColor("#DCFCE7")
            val completeRowBg = if (dark) Color.parseColor("#041F17") else Color.parseColor("#F0FDF4")

            for ((idx, ch) in unitChapters.withIndex()) {
                val isChDone = AppPreferences.isChapterCompleted(this, summary.id, ch.id)
                notesBrowserDebugViewBuildCount += if (isChDone) 8 else 7

                // Clean tappable Chapter Card with smooth staggered enter animation
                val chCard = MaterialCardView(this).apply {
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply {
                        if (idx < unitChapters.lastIndex) bottomMargin = (10 * dp).roundToInt()
                    }
                    radius = 14 * dp
                    cardElevation = 0f
                    strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                    setCardBackgroundColor(if (isChDone) completeRowBg else cardBg)
                    strokeColor = if (isChDone) completeInk else cardStroke
                    isClickable = true
                    isFocusable = true
                    setOnClickListener {
                        runUiSafely("Open chapter notes") {
                            activeScope = ExportScope.SINGLE
                            activeUnitId = unit.id
                            activeChapterId = ch.id
                            openNotesReaderForCurrentSelection()
                        }
                    }
                    alpha = 0f
                    translationY = 10 * dp
                    animate()
                        .alpha(1f)
                        .translationY(0f)
                        .setStartDelay((idx.coerceAtMost(8) * 28L))
                        .setDuration(220L)
                        .start()
                }

                val chCardInner = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    val pH = (13 * dp).roundToInt()
                    val pV = (12 * dp).roundToInt()
                    setPadding(pH, pV, pH, pV)
                }

                // TOP ROW: Full-width, unobstructed chapter title
                val chTitle = TextView(this).apply {
                    val prefix = if (isChDone) "✓ " else ""
                    text = prefix + formatChapterTitleLabel(
                        chapterId = ch.id,
                        titleHindi = ch.titleHindi,
                        titleEnglish = ch.titleEnglish,
                        isUrdu = isUrdu,
                        useEnglish = useEnglish
                    )
                    layoutDirection = if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
                    setTextColor(if (isChDone) completeInk else primaryInk)
                    setTypeface(null, Typeface.BOLD)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.8f)
                    setLineSpacing(2 * dp, 1.0f)
                }
                chCardInner.addView(chTitle)

                if (isChDone) {
                    val badge = TextView(this).apply {
                        text = when {
                            isUrdu -> "✓ مکمل"
                            useEnglish -> "✓ Complete"
                            else -> "✓ पूर्ण"
                        }
                        setTextColor(completeInk)
                        background = GradientDrawable().apply {
                            shape = GradientDrawable.RECTANGLE
                            cornerRadius = 999f * dp
                            setColor(completeBadgeBg)
                        }
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                        setTypeface(null, Typeface.BOLD)
                        setPadding((9 * dp).roundToInt(), (3 * dp).roundToInt(), (9 * dp).roundToInt(), (3 * dp).roundToInt())
                        layoutParams = LinearLayout.LayoutParams(
                            LinearLayout.LayoutParams.WRAP_CONTENT,
                            LinearLayout.LayoutParams.WRAP_CONTENT
                        ).apply { topMargin = (6 * dp).roundToInt() }
                    }
                    chCardInner.addView(badge)
                }

                // Subtle divider between title & metadata row
                val chDivider = View(this).apply {
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        (1 * dp).roundToInt().coerceAtLeast(1)
                    ).apply {
                        topMargin = (10 * dp).roundToInt()
                        bottomMargin = (9 * dp).roundToInt()
                    }
                    setBackgroundColor(dividerCol)
                }
                chCardInner.addView(chDivider)

                // Subject indicator badge + Marks/weightage metadata row
                val metaRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    )
                }

                val (subBadgeLabel, subBadgeBg, subBadgeInk) = when (summary.id.lowercase()) {
                    "physics" -> Triple(
                        if (useEnglish) "● PHY" else "● भौतिकी",
                        Color.parseColor(if (dark) "#0C2D48" else "#E0F2FE"),
                        Color.parseColor(if (dark) "#7DD3FC" else "#0369A1")
                    )
                    "chemistry" -> Triple(
                        if (useEnglish) "● CHEM" else "● रसायन",
                        Color.parseColor(if (dark) "#241645" else "#EDE9FE"),
                        Color.parseColor(if (dark) "#DDD6FE" else "#6D28D9")
                    )
                    "biology" -> Triple(
                        if (useEnglish) "● BIO" else "● जीव",
                        Color.parseColor(if (dark) "#063529" else "#D1FAE5"),
                        Color.parseColor(if (dark) "#6EE7B7" else "#047857")
                    )
                    "mathematics" -> Triple(
                        if (useEnglish) "● MATH" else "● गणित",
                        Color.parseColor(if (dark) "#3B2606" else "#FEF3C7"),
                        Color.parseColor(if (dark) "#FDE68A" else "#B45309")
                    )
                    "english" -> Triple(
                        "● ENG",
                        Color.parseColor(if (dark) "#3F0D1D" else "#FFE4E6"),
                        Color.parseColor(if (dark) "#FECDD3" else "#BE123C")
                    )
                    "hindi" -> Triple(
                        if (useEnglish) "● HIN" else "● हिंदी",
                        Color.parseColor(if (dark) "#3D1808" else "#FFEDD5"),
                        Color.parseColor(if (dark) "#FED7AA" else "#C2410C")
                    )
                    "urdu" -> Triple(
                        "● اردو",
                        Color.parseColor(if (dark) "#062F2C" else "#CCFBF1"),
                        Color.parseColor(if (dark) "#99F6E4" else "#0F766E")
                    )
                    else -> Triple(
                        "● ${summary.shortCode}",
                        accentSoftBg,
                        accentInk
                    )
                }

                val subBadgeView = TextView(this).apply {
                    text = subBadgeLabel
                    setTextColor(subBadgeInk)
                    background = android.graphics.drawable.GradientDrawable().apply {
                        setColor(subBadgeBg)
                        cornerRadius = 6 * dp
                        setStroke((1 * dp).roundToInt().coerceAtLeast(1), subBadgeInk)
                    }
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.4f)
                    setTypeface(null, Typeface.BOLD)
                    setPadding((7 * dp).roundToInt(), (2 * dp).roundToInt(), (7 * dp).roundToInt(), (2 * dp).roundToInt())
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply { marginEnd = (8 * dp).roundToInt() }
                }
                metaRow.addView(subBadgeView)

                val marksText = if (ch.bsebMarksRange.isNotBlank()) "${ch.bsebMarksRange} · NCERT" else "NCERT"
                val marksPill = TextView(this).apply {
                    text = marksText
                    setTextColor(secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                    setTypeface(null, Typeface.BOLD)
                }
                metaRow.addView(marksPill)
                chCardInner.addView(metaRow)

                chCard.addView(chCardInner)
                expandedBody.addView(chCard)
            }
            android.util.Log.d(
                "NotesBrowserPerf",
                "unitBuild subject=${summary.id} unit=${unit.id} chapters=${unitChapters.size} totalViewsBuilt=$notesBrowserDebugViewBuildCount"
            )
            } // end ensureExpandedBodyBuilt

            if (isExpanded) ensureExpandedBodyBuilt()
            headerRow.setOnClickListener {
                isExpanded = !isExpanded
                val nextIds = (AppPreferences.getExpandedNotesUnits(this, summary.id) ?: expandedUnitIds).toMutableSet()
                if (isExpanded) {
                    nextIds.add(unit.id)
                    ensureExpandedBodyBuilt()
                } else {
                    nextIds.remove(unit.id)
                }
                AppPreferences.setExpandedNotesUnits(this, summary.id, nextIds)
                chevronView.text = if (isExpanded) "▲" else "▼"
                divider.visibility = if (isExpanded) View.VISIBLE else View.GONE
                expandedBody.visibility = if (isExpanded) View.VISIBLE else View.GONE
            }

            cardBody.addView(expandedBody)

            unitCard.addView(cardBody)
            container.addView(unitCard)
        }
        android.util.Log.d(
            "NotesBrowserPerf",
            "renderNotesUnitsBrowser subject=${summary.id} units=${summary.units.size} totalChapters=${summary.chapterSummaries.size} initialViewsBuilt=$notesBrowserDebugViewBuildCount"
        )
    } else {
        val completeInk = if (dark) Color.parseColor("#34D399") else Color.parseColor("#047857")
        val completeRowBg = if (dark) Color.parseColor("#041F17") else Color.parseColor("#F0FDF4")
        for (ch in summary.chapterSummaries) {
            val isChDone = AppPreferences.isChapterCompleted(this, summary.id, ch.id)
            val card = MaterialCardView(this).apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (8 * dp).roundToInt() }
                radius = 10 * dp
                cardElevation = 0f
                strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                setCardBackgroundColor(if (isChDone) completeRowBg else cardBg)
                strokeColor = if (isChDone) completeInk else cardStroke
                setOnClickListener {
                    runUiSafely("Open chapter notes") {
                        activeScope = ExportScope.SINGLE
                        activeChapterId = ch.id
                        activeUnitId = ch.unitId
                        openNotesReaderForCurrentSelection()
                    }
                }
            }
            val tv = TextView(this).apply {
                val doneSuffix = if (isChDone) {
                    when {
                        isUrdu -> "  ✓ مکمل"
                        useEnglish -> "  ✓ Complete"
                        else -> "  ✓ पूर्ण"
                    }
                } else ""
                val baseTitle = formatChapterTitleLabel(
                    chapterId = ch.id,
                    titleHindi = ch.titleHindi,
                    titleEnglish = ch.titleEnglish,
                    isUrdu = isUrdu,
                    useEnglish = useEnglish
                )
                text = "$baseTitle$doneSuffix"
                setTextColor(if (isChDone) completeInk else primaryInk)
                if (isChDone) setTypeface(null, Typeface.BOLD)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                val p = (12 * dp).roundToInt()
                setPadding(p, p, p, p)
            }
            card.addView(tv)
            container.addView(card)
        }
    }
}


internal fun MainActivity.openNotesReaderForCurrentSelection() {
    showNotesLevel(NotesLevel.READER)
    loadSelectedSubjectChapters()
}


internal fun MainActivity.setupNotesNavigationAndUtilities() {
    setSafeClickListener(binding.notesUnitsBrowser.btnNotesBackToSubjects, "Back to subjects") {
        showNotesLevel(NotesLevel.SUBJECTS)
    }

    setSafeClickListener(binding.notesUnitsBrowser.btnOpenMultiChapterPicker, "Open Custom Study picker") {
        showSearchableChapterUnitPicker(lockedSubject = true)
    }

    setSafeClickListener(binding.notesUnitsBrowser.btnOpenFullBook, "Open Custom A4 PDF Builder") {
        showCustomPdfBuilderDialog()
    }

    setSafeClickListener(binding.notesReaderStage.btnNotesBackToUnits, "Back to units") {
        closeChapterSearchBar()
        showNotesLevel(NotesLevel.UNITS)
    }

    setSafeClickListener(binding.notesReaderStage.btnChapterUnitPicker, "Open chapter selector") {
        showSearchableChapterUnitPicker()
    }

    setSafeClickListener(binding.notesReaderStage.btnToggleFullScreen, "Toggle full-screen reading") {
        toggleFullScreenReadingMode(!isFullScreenReading)
    }

    setSafeClickListener(binding.notesReaderStage.btnExitFullScreen, "Exit full-screen reading") {
        toggleFullScreenReadingMode(false)
    }

    setSafeClickListener(binding.btnNotesModeA4, "Switch to A4 Chapter Notes") {
        setNotesMode(NotesMode.A4_NOTES)
    }

    setSafeClickListener(binding.btnNotesModeEbooks, "Switch to NCERT / BSEB E-Books") {
        setNotesMode(NotesMode.EBOOKS)
    }

    setSafeClickListener(binding.ebooksSubpageView.btnEbooksSubpageBack, "Back to E-Book subjects") {
        openEbooksSubjectSubpage(null)
    }

    listOf(
        binding.btnNotesQuickNotices,
        binding.notesUnitsBrowser.btnUnitsQuickNotices,
        binding.ebooksSubpageView.btnEbooksQuickNotices
    ).forEach { btn ->
        setSafeClickListener(btn, "Open Official Board Notices") {
            showOfficialBsebNoticesDrawer()
        }
    }
    listOf(
        binding.btnNotesQuickSettings,
        binding.ebooksSubpageView.btnEbooksQuickSettings
    ).forEach { btn ->
        setSafeClickListener(btn, "Open Settings") {
            openSettingsScreen()
        }
    }
    setSafeClickListener(binding.notesUnitsBrowser.btnUnitsQuickSettings, "Open Navigation Menu") {
        showNavigationDrawerDialog()
    }

    setSafeClickListener(binding.notesReaderStage.btnToggleReadingControls, "Toggle reading controls") {
        val showing = binding.notesReaderStage.notesReadingControlsBar.visibility == View.VISIBLE
        binding.notesReaderStage.notesReadingControlsBar.visibility = if (showing) View.GONE else View.VISIBLE
        syncQuickReadingControlsUi()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickFontMinus, "Decrease reading font size") {
        val next = (printState.fontSizePx - 0.5f).coerceIn(8.5f, 14.5f)
        printState = printState.copy(fontSizePx = next)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickFontPlus, "Increase reading font size") {
        val next = (printState.fontSizePx + 0.5f).coerceIn(8.5f, 14.5f)
        printState = printState.copy(fontSizePx = next)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickFontStyle, "Toggle Textbook or Kalam style") {
        val nextHand = !printState.useHandwrittenFont
        AppPreferences.setHandwrittenFontEnabled(this, nextHand)
        printState = printState.copy(useHandwrittenFont = nextHand)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickLineSpacing, "Cycle line spacing") {
        val nextLine = when {
            printState.lineHeight <= 1.3f -> 1.4f
            printState.lineHeight <= 1.5f -> 1.6f
            else -> 1.25f
        }
        printState = printState.copy(lineHeight = nextLine)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickPyqFilter, "Cycle PYQ filter") {
        val nextFilter = when (printState.pyqFilterMode) {
            PyqFilterMode.ALL -> PyqFilterMode.REPEATED_VVI
            PyqFilterMode.REPEATED_VVI -> PyqFilterMode.UNIQUE_ONLY
            PyqFilterMode.UNIQUE_ONLY -> PyqFilterMode.ALL
        }
        AppPreferences.setPyqFilterMode(this, nextFilter)
        printState = printState.copy(pyqFilterMode = nextFilter)
        AppPreferences.savePrintState(this, printState)
        syncQuickReadingControlsUi()
        renderNotesDocument()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickSections, "Toggle reading sections") {
        showQuickSectionsPickerDialog()
    }

    val printAllowed = AppPreferences.isFeatureEnabledCached(this, "print_export")
    val quickPdfAllowed = AppPreferences.isFeatureEnabledCached(this, "quick_pdf_export")
    binding.notesReaderStage.btnOpenPrintStudio.visibility = if (printAllowed) View.VISIBLE else View.GONE
    binding.notesReaderStage.btnQuickDownloadPdf.visibility = if (quickPdfAllowed) View.VISIBLE else View.GONE

    setSafeClickListener(binding.notesReaderStage.btnOpenPrintStudio, "Open Print Studio") {
        if (!AppPreferences.isFeatureEnabledCached(this, "print_export")) return@setSafeClickListener
        showPrintStudioModal()
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickDownloadPdf, "Download A4 PDF") {
        if (!AppPreferences.isFeatureEnabledCached(this, "quick_pdf_export")) return@setSafeClickListener
        runWhenNotesReady { triggerA4SaveExport() }
    }

    setSafeClickListener(binding.notesReaderStage.btnQuickSharePdf, "Share Notes PDF") {
        runWhenNotesReady { triggerA4ShareExport() }
    }

    setSafeClickListener(binding.notesReaderStage.btnJumpTheory, "Open theory") {
        binding.notesReaderStage.notesWebView.evaluateJavascript("if (window.jumpToNotesSection) window.jumpToNotesSection('theory');", null)
    }
    setSafeClickListener(binding.notesReaderStage.btnJumpTables, "Open tables and diagrams") {
        binding.notesReaderStage.notesWebView.evaluateJavascript("if (window.jumpToNotesSection) window.jumpToNotesSection('tables');", null)
    }
    setSafeClickListener(binding.notesReaderStage.btnJumpPyqs, "Open previous questions") {
        binding.notesReaderStage.notesWebView.evaluateJavascript("if (window.jumpToNotesSection) window.jumpToNotesSection('pyqs');", null)
    }

    setSafeClickListener(binding.notesReaderStage.btnToggleChapterSearch, "Search chapter") {
        val showing = binding.notesReaderStage.chapterSearchBar.visibility == View.VISIBLE
        if (showing) {
            closeChapterSearchBar()
        } else {
            binding.notesReaderStage.chapterSearchBar.visibility = View.VISIBLE
            binding.notesReaderStage.etChapterSearchInput.requestFocus()
        }
    }

    binding.notesReaderStage.btnToggleNotesToolsDrawer.visibility = View.GONE
    binding.notesReaderStage.notesToolsDrawer.visibility = View.GONE

    binding.notesReaderStage.etChapterSearchInput.addTextChangedListener(object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
            runInChapterSearch(s?.toString().orEmpty(), 0)
        }
        override fun afterTextChanged(s: Editable?) = Unit
    })

    setSafeClickListener(binding.notesReaderStage.btnSearchPrev, "Find previous match") {
        runInChapterSearch(binding.notesReaderStage.etChapterSearchInput.text?.toString().orEmpty(), -1)
    }
    setSafeClickListener(binding.notesReaderStage.btnSearchNext, "Find next match") {
        runInChapterSearch(binding.notesReaderStage.etChapterSearchInput.text?.toString().orEmpty(), 1)
    }
    setSafeClickListener(binding.notesReaderStage.btnSearchClose, "Close chapter search") {
        closeChapterSearchBar()
    }

    binding.notesReaderStage.btnCompleteChapter.setOnClickListener {
        runUiSafely("Toggle chapter complete") {
            val sub = activeSubject ?: return@runUiSafely
            val ch = sub.chapters.firstOrNull { it.id == activeChapterId }
                ?: sub.chapters.firstOrNull()
                ?: return@runUiSafely
            val nowComplete = AppPreferences.toggleChapterCompleted(this, sub.id, ch.id)
            updateCompleteChapterButtonUi()
            if (dashboardWebViewReady) {
                binding.dashboardWebView.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
            }
            val isEn = printState.studyMedium == StudyMedium.ENGLISH
            if (nowComplete) {
                showNativeCompletionPop(
                    label = if (isEn) "Chapter ${ch.id} Completed!" else "अध्याय ${ch.id} पूर्ण हुआ!",
                    anchorView = binding.notesReaderStage.btnCompleteChapter
                )
            } else {
                Toast.makeText(
                    this,
                    if (isEn) "Marked incomplete" else "अपूर्ण चिह्नित किया गया",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }

    binding.notesReaderStage.btnBookmarkChapter.setOnClickListener {
        runUiSafely("Bookmark chapter") {
            val sub = activeSubject ?: return@runUiSafely
            val ch = sub.chapters.firstOrNull { it.id == activeChapterId }
                ?: sub.chapters.firstOrNull()
                ?: return@runUiSafely
            val saved = AppPreferences.toggleChapterBookmark(
                context = this,
                subjectId = sub.id,
                subjectHindi = sub.nameHindi,
                chapterId = ch.id,
                chapterTitle = ch.titleHindi
            )
            updateBookmarkButtonUi()
            if (dashboardWebViewReady) {
                binding.dashboardWebView.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
            }
            Toast.makeText(
                this,
                if (saved) "Bookmarked: ${ch.titleHindi}" else "Bookmark removed",
                Toast.LENGTH_SHORT
            ).show()
        }
    }
}


internal fun MainActivity.closeChapterSearchBar() {
    runUiSafely("Close chapter search") {
        binding.notesReaderStage.chapterSearchBar.visibility = View.GONE
        binding.notesReaderStage.etChapterSearchInput.setText("")
        binding.notesReaderStage.tvSearchMatchCount.text = ""
        binding.notesReaderStage.notesWebView.evaluateJavascript("if (window.clearNotesSearch) window.clearNotesSearch();", null)
    }
}


internal fun MainActivity.runInChapterSearch(query: String, stepDir: Int) {
    runUiSafely("Search chapter") {
        val qJson = JSONObject.quote(query)
        binding.notesReaderStage.notesWebView.evaluateJavascript(
            "window.searchInNotes ? window.searchInNotes($qJson, $stepDir) : '0/0';"
        ) { raw ->
            val cleaned = raw?.trim('"').orEmpty()
            binding.notesReaderStage.tvSearchMatchCount.text = if (query.isBlank()) "" else cleaned
        }
    }
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.updateChapterUnitPickerLabel() {
    val summary = activeSubjectSummary
    if (summary == null) {
        binding.notesReaderStage.tvActiveChapterUnitLabel.text = "Select Chapter"
        return
    }
    val chapterSummaries = summary.chapterSummaries
    val isUrdu = (AppPreferences.baseSubjectIdOf(summary.id) == "urdu")
    val useEnglish = !isUrdu &&
        (summary.id == "english" || (printState.studyMedium == StudyMedium.ENGLISH && AppPreferences.supportsMediumToggle(summary.id)))
    val label = when (activeScope) {
        ExportScope.BOOK -> when {
            isUrdu -> "${summary.nameHindi} · مکمل کتاب (${chapterSummaries.size})"
            useEnglish -> "${summary.nameEnglish} · Full Book (${chapterSummaries.size} Ch)"
            else -> "${summary.nameHindi} · पूरी पुस्तक (${chapterSummaries.size} अध्याय)"
        }
        ExportScope.CUSTOM -> {
            val count = customSelectedChapterIds.size.coerceAtLeast(1)
            val chWord = if (count == 1) "Chapter" else "Chapters"
            when {
                isUrdu -> "${summary.nameHindi} · $count منتخب اسباق"
                useEnglish -> "${summary.nameEnglish} · $count Selected $chWord"
                else -> "${summary.nameHindi} · $count चयनित अध्याय"
            }
        }
        ExportScope.UNIT -> {
            val u = summary.units.firstOrNull { it.id == activeUnitId } ?: summary.units.firstOrNull()
            if (u != null) {
                formatUnitHeading(u, isUrdu = isUrdu, useEnglish = useEnglish)
            } else {
                if (useEnglish) summary.nameEnglish else summary.nameHindi
            }
        }
        ExportScope.SINGLE -> {
            val ch = chapterSummaries.firstOrNull { it.id == activeChapterId }
                ?: chapterSummaries.firstOrNull()
            if (ch != null) {
                formatChapterTitleLabel(
                    chapterId = ch.id,
                    titleHindi = ch.titleHindi,
                    titleEnglish = ch.titleEnglish,
                    isUrdu = isUrdu,
                    useEnglish = useEnglish
                )
            } else {
                if (useEnglish) summary.nameEnglish else summary.nameHindi
            }
        }
    }
    val topicCount = activeFocusedTopicsByChapter.values.sumOf { it.size }
    val finalLabel = if (topicCount > 0) "$label · 🎯 $topicCount" else label
    binding.notesReaderStage.tvActiveChapterUnitLabel.text = finalLabel
    binding.notesReaderStage.tvActiveChapterUnitLabel.layoutDirection =
        if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
}


internal fun MainActivity.buildNativeSyncPayloadJson(): String {
    val hostActivity = this
    val payload = JSONObject().apply {
        put("dark", AppPreferences.isDarkThemeActive(hostActivity))
        put("themeMode", AppPreferences.getResolvedThemeKey(hostActivity))
        put("accentColor", AppPreferences.getCustomAccentHex(hostActivity))
        put("uiScale", AppPreferences.getUiScale(hostActivity).toDouble())
        put("studyMedium", printState.studyMedium.prefValue)
        put("activeLanguageSubject", AppPreferences.getActiveLanguageSubject(hostActivity).prefValue)
        put("enabledSubjects", org.json.JSONArray(AppPreferences.getEnabledSubjectsJson(hostActivity)))
        put("floatingAiBubbleEnabled", AppPreferences.isFloatingAiBubbleEnabled(hostActivity))
        put("ttsSpeechRate", AppPreferences.getTtsSpeechRate(hostActivity).toDouble())
        put("deviceUuid", AppPreferences.getOrCreateDeviceUuid(hostActivity))
        put("studentName", AppPreferences.getStudentName(hostActivity))
        put("studentDistrict", AppPreferences.getStudentDistrict(hostActivity))
        put("goalCategory", AppPreferences.getGoalCategory(hostActivity))
        put("board", AppPreferences.getStudentBoard(hostActivity))
        put("classLevel", AppPreferences.getClassLevel(hostActivity))
        put("stream", AppPreferences.getStudentStream(hostActivity))
        put("targetTrackId", AppPreferences.getTargetTrackId(hostActivity))
        put("targetBoardScore", AppPreferences.getTargetBoardScore(hostActivity))
        put("dailyTargetGoal", AppPreferences.getDailyTargetGoal(hostActivity))
        put("officialNoticeAutofetchEligible", AppPreferences.isOfficialNoticeAutofetchEligible(hostActivity))
        put("featureControlsJson", AppPreferences.getFeatureControlsJson(hostActivity))
        put("firebaseConfigured", FirebaseCommunityStore.isConfigured(hostActivity))
    }
    return payload.toString()
}


internal fun MainActivity.pushNativeStateToWebView(view: WebView?) {
    if (view == null) return
    val jsDark = if (AppPreferences.isDarkThemeActive(this)) "true" else "false"
    val jsMed = JSONObject.quote(printState.studyMedium.prefValue)
    val jsLang = JSONObject.quote(AppPreferences.getActiveLanguageSubject(this).prefValue)
    val jsPayload = JSONObject.quote(buildNativeSyncPayloadJson())
    view.evaluateJavascript(
        "if (window.syncFromNative) { window.syncFromNative($jsPayload); } else { if (window.setAppTheme) window.setAppTheme($jsDark); if (window.setStudyMedium) window.setStudyMedium($jsMed); if (window.setActiveLanguageSubject) window.setActiveLanguageSubject($jsLang); }",
        null
    )
}


internal fun MainActivity.pushNativeStateToWebViews() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        if (dashboardWebViewReady) pushNativeStateToWebView(binding.dashboardWebView)
        if (revisionWebViewReady) pushNativeStateToWebView(binding.revisionWebView)
        if (testsWebViewReady) pushNativeStateToWebView(binding.testsWebView)
    }
}


internal fun MainActivity.updateBookmarkButtonUi() {
    val summary = activeSubjectSummary ?: return
    val bookmarked = AppPreferences.isChapterBookmarked(this, summary.id, activeChapterId)
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val dark = AppPreferences.isDarkThemeActive(this)
    val accent = if (dark) Color.parseColor("#F59E0B") else Color.parseColor("#B45309")
    val primaryInk = if (dark) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary_light)
    val border = if (dark) Color.parseColor("#222222") else ContextCompat.getColor(this, R.color.border_light)

    binding.notesReaderStage.btnBookmarkChapter.text = when {
        bookmarked && isEn -> "★ Bookmarked"
        bookmarked -> "★ सेव किया गया"
        isEn -> "☆ Bookmark"
        else -> "☆ बुकमार्क"
    }
    binding.notesReaderStage.btnBookmarkChapter.setTextColor(if (bookmarked) accent else primaryInk)
    binding.notesReaderStage.btnBookmarkChapter.strokeColor = ColorStateList.valueOf(if (bookmarked) accent else border)
}


internal fun MainActivity.updateCompleteChapterButtonUi() {
    val summary = activeSubjectSummary ?: return
    val completed = AppPreferences.isChapterCompleted(this, summary.id, activeChapterId)
    val isUrdu = (AppPreferences.baseSubjectIdOf(summary.id) == "urdu")
    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val dark = AppPreferences.isDarkThemeActive(this)
    val completeInk = if (dark) Color.parseColor("#6EE7B7") else Color.parseColor("#047857")
    val completeStroke = Color.parseColor("#10B981")
    val completeBg = if (dark) Color.parseColor("#064E3B") else Color.parseColor("#ECFDF5")
    val primaryInk = if (dark) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary_light)
    val border = if (dark) Color.parseColor("#222222") else ContextCompat.getColor(this, R.color.border_light)

    binding.notesReaderStage.btnCompleteChapter.text = when {
        completed && isUrdu -> "✓ مکمل"
        completed && isEn -> "✓ Complete"
        completed -> "✓ पूर्ण"
        isUrdu -> "○ مکمل کریں"
        isEn -> "○ Mark Complete"
        else -> "○ पूर्ण करें"
    }
    binding.notesReaderStage.btnCompleteChapter.setTextColor(if (completed) completeInk else primaryInk)
    binding.notesReaderStage.btnCompleteChapter.strokeColor = ColorStateList.valueOf(if (completed) completeStroke else border)
    binding.notesReaderStage.btnCompleteChapter.backgroundTintList = ColorStateList.valueOf(
        if (completed) completeBg else Color.TRANSPARENT
    )
}


internal fun MainActivity.showNativeCompletionPop(label: String, anchorView: View? = null) {
    runUiSafely("Completion animation") {
        val dp = resources.displayMetrics.density
        anchorView?.let { v ->
            v.performHapticFeedback(
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    HapticFeedbackConstants.CONFIRM
                } else {
                    HapticFeedbackConstants.VIRTUAL_KEY
                }
            )
            v.animate().cancel()
            v.scaleX = 0.86f
            v.scaleY = 0.86f
            v.animate()
                .scaleX(1.08f)
                .scaleY(1.08f)
                .setDuration(150L)
                .setInterpolator(OvershootInterpolator(2.4f))
                .withEndAction {
                    v.animate().scaleX(1f).scaleY(1f).setDuration(130L).start()
                }
                .start()
        }

        val rootGroup = window.decorView as? ViewGroup ?: return@runUiSafely
        activeCompletionPopView?.let { old ->
            rootGroup.removeView(old)
            activeCompletionPopView = null
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            val pH = (16 * dp).roundToInt()
            val pV = (10 * dp).roundToInt()
            setPadding(pH, pV, pH, pV)
            elevation = 10 * dp
            background = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = 999 * dp
                setColor(Color.parseColor("#065F46"))
                setStroke((1.5f * dp).roundToInt().coerceAtLeast(1), Color.parseColor("#34D399"))
            }
        }

        val badge = TextView(this).apply {
            text = "✓"
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTypeface(null, Typeface.BOLD)
            val size = (26 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(size, size).apply {
                marginEnd = (10 * dp).roundToInt()
            }
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#10B981"))
            }
            scaleX = 0.4f
            scaleY = 0.4f
        }

        val textView = TextView(this).apply {
            text = label
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTypeface(null, Typeface.BOLD)
        }

        card.addView(badge)
        card.addView(textView)

        val lp = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
        ).apply {
            bottomMargin = (92 * dp).roundToInt()
        }

        card.alpha = 0f
        card.scaleX = 0.72f
        card.scaleY = 0.72f
        card.translationY = 24 * dp
        rootGroup.addView(card, lp)
        activeCompletionPopView = card

        card.animate()
            .alpha(1f)
            .scaleX(1f)
            .scaleY(1f)
            .translationY(0f)
            .setDuration(260L)
            .setInterpolator(OvershootInterpolator(2.0f))
            .start()

        badge.animate()
            .scaleX(1f)
            .scaleY(1f)
            .setStartDelay(70L)
            .setDuration(240L)
            .setInterpolator(OvershootInterpolator(2.6f))
            .start()

        card.postDelayed({
            if (activeCompletionPopView === card && !isFinishing && !isDestroyed) {
                card.animate()
                    .alpha(0f)
                    .scaleX(0.9f)
                    .scaleY(0.9f)
                    .translationY(14 * dp)
                    .setDuration(220L)
                    .withEndAction {
                        rootGroup.removeView(card)
                        if (activeCompletionPopView === card) activeCompletionPopView = null
                    }
                    .start()
            }
        }, 1350L)
    }
}


