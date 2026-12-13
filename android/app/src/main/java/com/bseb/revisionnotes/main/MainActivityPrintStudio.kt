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


internal fun MainActivity.loadSubject(subjectId: String, initialChapterId: Int, switchToNotes: Boolean) {
    val summary = subjectSummaries.firstOrNull { it.id == subjectId }
    if (summary == null) {
        showActionError("The selected subject is unavailable.")
        return
    }
    subjectLoadJob?.cancel()
    notesRenderJob?.cancel()
    renderRequestId++
    activeSubjectSummary = summary
    activeSubject = summary.toFullModel(emptyList())
    refreshSubjectSmartToolsVisibility()
    activeScope = ExportScope.SINGLE
    customSelectedChapterIds.clear()
    selectedNotesTopicIds.clear()
    activeFocusedTopicsByChapter = emptyMap()
    val targetChapter = summary.chapterSummaries.firstOrNull { it.id == initialChapterId }
        ?: summary.chapterSummaries.firstOrNull()
    activeChapterId = targetChapter?.id ?: 1
    activeUnitId = targetChapter?.unitId ?: summary.units.firstOrNull()?.id.orEmpty()
    notesRenderedOnce = false
    notesDocumentReady = false

    updateChapterUnitPickerLabel()
    updateBookmarkButtonUi()
    updateCompleteChapterButtonUi()

    if (switchToNotes) {
        notesMode = NotesMode.A4_NOTES
        showNotesLevel(NotesLevel.READER)
        switchTab(R.id.nav_notes)
        loadSelectedSubjectChapters()
    } else if (activeTabId == R.id.nav_notes && notesMode == NotesMode.A4_NOTES && notesLevel == NotesLevel.READER) {
        loadSelectedSubjectChapters()
    }
}


internal fun SubjectSummaryModel.toFullModel(chapters: List<ChapterModel>) = SubjectFullModel(
    id = id,
    nameHindi = nameHindi,
    nameEnglish = nameEnglish,
    shortCode = shortCode,
    totalMarksLabel = totalMarksLabel,
    subtitleHindi = subtitleHindi,
    units = units,
    chapters = chapters
)


internal fun MainActivity.selectedChapterIds(summary: SubjectSummaryModel): List<Int> = when (activeScope) {
    ExportScope.SINGLE -> listOfNotNull(
        summary.chapterSummaries.firstOrNull { it.id == activeChapterId }?.id
            ?: summary.chapterSummaries.firstOrNull()?.id
    )
    ExportScope.UNIT -> {
        val unitIds = summary.units.firstOrNull { it.id == activeUnitId }?.chapterIds.orEmpty().toSet()
        summary.chapterSummaries.filter { it.id in unitIds }.map { it.id }
            .ifEmpty { listOfNotNull(summary.chapterSummaries.firstOrNull()?.id) }
    }
    ExportScope.CUSTOM -> {
        val valid = summary.chapterSummaries.filter { customSelectedChapterIds.contains(it.id) }.map { it.id }
        valid.ifEmpty { listOfNotNull(summary.chapterSummaries.firstOrNull()?.id) }
    }
    ExportScope.BOOK -> summary.chapterSummaries.map { it.id }
}


internal fun MainActivity.loadSelectedSubjectChapters() {
    val summary = activeSubjectSummary ?: return
    val requestedChapterIds = selectedChapterIds(summary)
    if (requestedChapterIds.isEmpty()) {
        subjectLoadJob?.cancel()
        notesRenderJob?.cancel()
        activeSubject = summary.toFullModel(emptyList())
        showNotesUnavailableMessage()
        return
    }
    subjectLoadJob?.cancel()
    notesRenderJob?.cancel()
    notesDocumentReady = false
    notesRenderedOnce = false
    binding.notesReaderStage.notesLoadingIndicator.visibility = View.VISIBLE

    subjectLoadJob = lifecycleScope.launch {
        try {
            val loaded = withContext(Dispatchers.IO) {
                repository.getSubjectFull(summary.id, requestedChapterIds.toSet())
            }
            if (activeSubjectSummary?.id != summary.id || isFinishing || isDestroyed) return@launch
            activeSubject = loaded
            updateChapterUnitPickerLabel()
            updateBookmarkButtonUi()
            updateCompleteChapterButtonUi()
            renderNotesDocument()
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e("MainActivity", "Unable to load selected chapters for ${summary.id}", ex)
            binding.notesReaderStage.notesLoadingIndicator.visibility = View.GONE
            showNotesUnavailableMessage()
            showActionError("Chapter data could not be loaded.")
        }
    }
}


internal fun MainActivity.getSelectedChapters(): List<ChapterModel> {
    val sub = activeSubject ?: return emptyList()
    return when (activeScope) {
        ExportScope.SINGLE -> sub.chapters.filter { it.id == activeChapterId }
            .ifEmpty { listOfNotNull(sub.chapters.firstOrNull()) }
        ExportScope.UNIT -> {
            val unit = sub.units.firstOrNull { it.id == activeUnitId }
            if (unit != null) sub.chapters.filter { unit.chapterIds.contains(it.id) }
            else sub.chapters
        }
        ExportScope.CUSTOM -> {
            sub.chapters.filter { customSelectedChapterIds.contains(it.id) }
                .ifEmpty { sub.chapters }
        }
        ExportScope.BOOK -> sub.chapters
    }
}


internal fun MainActivity.renderNotesDocument() {
    val sub = activeSubject ?: run {
        showNotesUnavailableMessage()
        return
    }
    val chapters = getSelectedChapters()
    if (chapters.isEmpty()) {
        showNotesUnavailableMessage()
        return
    }

    binding.notesReaderStage.tvSearchMatchCount.text = ""

    val dm = resources.displayMetrics
    val density = dm.density.takeIf { it.isFinite() && it > 0f } ?: 1.0f
    val xdpi = dm.xdpi.takeIf { it.isFinite() && it > 72f } ?: (160f * density)
    val ydpi = dm.ydpi.takeIf { it.isFinite() && it > 72f } ?: (160f * density)
    val cssPxPerMmX = (xdpi / 25.4f) / density
    val cssPxPerMmY = (ydpi / 25.4f) / density
    val requestedState = printState.copy(realPhysicalScale = false)
    val requestedScope = activeScope
    val requestId = ++renderRequestId
    notesRenderJob?.cancel()
    notesDocumentReady = false
    notesRenderedOnce = false
    expectedNotesUrl = "file:///android_asset/?render=$requestId"
    binding.notesReaderStage.notesLoadingIndicator.visibility = View.VISIBLE

    notesRenderJob = lifecycleScope.launch {
        try {
            val focusedMapSnapshot = activeFocusedTopicsByChapter
            val html = withContext(Dispatchers.IO) {
                PrintOptimizerManager.buildOfflineA4Document(
                    subject = sub,
                    chapters = chapters,
                    scope = requestedScope,
                    state = requestedState,
                    cssPxPerMmX = cssPxPerMmX,
                    cssPxPerMmY = cssPxPerMmY,
                    screenXdpi = xdpi,
                    focusedTopicsByChapter = focusedMapSnapshot
                )
            }
            if (requestId != renderRequestId || isFinishing || isDestroyed) return@launch
            recordTrustedWebViewUrl(binding.notesReaderStage.notesWebView, expectedNotesUrl)
            binding.notesReaderStage.notesWebView.stopLoading()
            binding.notesReaderStage.notesWebView.loadDataWithBaseURL(
                expectedNotesUrl,
                html,
                "text/html",
                "UTF-8",
                null
            )
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            if (requestId != renderRequestId) return@launch
            Log.e("MainActivity", "Unable to render A4 notes", ex)
            binding.notesReaderStage.notesLoadingIndicator.visibility = View.GONE
            showNotesUnavailableMessage()
            showActionError("Notes could not be rendered for this selection.")
        }
    }
}


internal fun MainActivity.showNotesUnavailableMessage() {
    val message = if (subjectSummaries.isEmpty()) {
        "Subject data is unavailable. Please reinstall the app."
    } else {
        "No chapters are available for this subject yet."
    }
    val html = "<!doctype html><meta charset=\"utf-8\"><body style=\"font:16px sans-serif;padding:24px;color:#334155\">${message}</body>"
    runCatching {
        notesDocumentReady = false
        notesRenderedOnce = false
        binding.notesReaderStage.notesLoadingIndicator.visibility = View.GONE
        expectedNotesUrl = "file:///android_asset/?fallback=${System.currentTimeMillis()}"
        recordTrustedWebViewUrl(binding.notesReaderStage.notesWebView, expectedNotesUrl)
        binding.notesReaderStage.notesWebView.loadDataWithBaseURL(expectedNotesUrl, html, "text/html", "UTF-8", null)
    }.onFailure { Log.e("MainActivity", "Unable to show notes fallback", it) }
}


internal fun MainActivity.applyThemeToPrintStudioModal(b: DialogPrintStudioBinding) {
    val dark = AppPreferences.isDarkThemeActive(this)
    val panelBg = if (dark) Color.BLACK else Color.WHITE
    val borderCol = if (dark) Color.parseColor("#222222") else ContextCompat.getColor(this, R.color.border_light)
    val primaryInk = if (dark) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary_light)
    val secondaryInk = if (dark) Color.parseColor("#9CA3AF") else ContextCompat.getColor(this, R.color.text_secondary_light)
    val accentInk = if (dark) Color.parseColor("#5EEAD4") else ContextCompat.getColor(this, R.color.brand_topbar)
    val accentSolid = if (dark) Color.parseColor("#0F4C5C") else ContextCompat.getColor(this, R.color.brand_topbar)

    b.printStudioScroll.setBackgroundColor(panelBg)
    b.printStudioRoot.setBackgroundColor(panelBg)
    b.tvStudioModalTitle.setTextColor(primaryInk)
    b.btnCloseStudioModal.setTextColor(secondaryInk)
    b.btnSilentA4Pdf.backgroundTintList = ColorStateList.valueOf(accentSolid)
    b.btnPrintManagerPdf.setTextColor(accentInk)
    b.btnPrintManagerPdf.strokeColor = ColorStateList.valueOf(accentInk)

    listOf(
        b.tvStudioPresetsLbl,
        b.tvStudioOrientLbl,
        b.tvStudioMarginsLbl,
        b.tvStudioLineSpacingLbl,
        b.tvStudioFontStyleLbl,
        b.tvStudioPyqFilterLbl
    ).forEach { it.setTextColor(secondaryInk) }

    b.tvFontSizeValue.setTextColor(accentInk)
    b.tvStudioSmartToolsLbl.setTextColor(accentInk)

    listOf(
        b.btnPresetPocket, b.btnPresetExam, b.btnPresetLarge,
        b.btnOrientPortrait, b.btnOrientLandscape,
        b.btnCol1, b.btnCol2, b.btnCol3,
        b.btnInkFull, b.btnInkEco, b.btnInkBw,
        b.btnFontMinus, b.btnFontPlus,
        b.btnMargin4, b.btnMargin8, b.btnMargin14,
        b.btnLineSpacing125, b.btnLineSpacing14, b.btnLineSpacing16,
        b.btnFontClean, b.btnFontKalam,
        b.btnPyqAll, b.btnPyqRepeatedVvi, b.btnPyqUnique
    ).forEach { btn ->
        btn.setTextColor(primaryInk)
        btn.strokeColor = ColorStateList.valueOf(borderCol)
    }

    listOf(
        b.cbIncludeFormulas, b.cbIncludeUnitsDimensions,
        b.switchShowTheory, b.switchShowTables, b.switchShowDiagrams,
        b.switchShowVvi, b.switchShowObjectivePyqs, b.switchShowShortPyqs,
        b.switchShowLongPyqs, b.switchShowExpected2027, b.switchHideAnswers,
        b.switchShowPageHeader
    ).forEach { cb ->
        cb.setTextColor(primaryInk)
        cb.buttonTintList = ColorStateList.valueOf(accentInk)
    }
}


internal fun MainActivity.showPrintStudioModal() {
    if (activeSubject?.chapters.isNullOrEmpty()) {
        showActionError("Wait for the selected chapter to finish loading before opening Print Studio.")
        return
    }
    val dialog = BottomSheetDialog(this)
    val modalBinding = DialogPrintStudioBinding.inflate(layoutInflater)
    dialog.setContentView(modalBinding.root)
    activeStudioBinding = modalBinding
    activeStudioDialog = dialog

    applyThemeToPrintStudioModal(modalBinding)
    syncStudioModalViews(modalBinding)
    refreshSubjectSmartToolsVisibility()

    setSafeClickListener(modalBinding.btnCloseStudioModal, "Close Print Studio") { dialog.dismiss() }

    setSafeClickListener(modalBinding.btnPresetPocket, "Apply Pocket preset") {
        printState = PrintOptimizerManager.pocketPreset(printState.orientation).copy(
            studentFooterLabel = printState.studentFooterLabel,
            studyMedium = printState.studyMedium,
            useHandwrittenFont = printState.useHandwrittenFont,
            pyqFilterMode = printState.pyqFilterMode,
            includeExpected2027 = printState.includeExpected2027,
            realPhysicalScale = false
        )
        syncStudioModalViews(modalBinding)
        renderNotesDocument()
    }
    setSafeClickListener(modalBinding.btnPresetExam, "Apply Exam Print preset") {
        printState = PrintOptimizerManager.examPreset(printState.orientation).copy(
            studentFooterLabel = printState.studentFooterLabel,
            studyMedium = printState.studyMedium,
            useHandwrittenFont = printState.useHandwrittenFont,
            pyqFilterMode = printState.pyqFilterMode,
            includeExpected2027 = printState.includeExpected2027,
            realPhysicalScale = false
        )
        syncStudioModalViews(modalBinding)
        renderNotesDocument()
    }
    setSafeClickListener(modalBinding.btnPresetLarge, "Apply Large Print preset") {
        printState = PrintOptimizerManager.largePrintPreset(printState.orientation).copy(
            studentFooterLabel = printState.studentFooterLabel,
            studyMedium = printState.studyMedium,
            useHandwrittenFont = printState.useHandwrittenFont,
            pyqFilterMode = printState.pyqFilterMode,
            includeExpected2027 = printState.includeExpected2027,
            realPhysicalScale = false
        )
        syncStudioModalViews(modalBinding)
        renderNotesDocument()
    }

    setSafeToggleListener(modalBinding.orientationToggleGroup, "Change page orientation") { checkedId, isChecked ->
        if (!isChecked) return@setSafeToggleListener
        val newOrient = if (checkedId == R.id.btnOrientLandscape) PageOrientation.LANDSCAPE else PageOrientation.PORTRAIT
        if (newOrient != printState.orientation) {
            val adjustedCols = if (newOrient == PageOrientation.PORTRAIT && printState.columnCount == 3) 2 else printState.columnCount
            printState = printState.copy(orientation = newOrient, columnCount = adjustedCols)
            syncStudioModalViews(modalBinding)
            renderNotesDocument()
        }
    }

    setSafeToggleListener(modalBinding.colToggleGroup, "Change page columns") { checkedId, isChecked ->
        if (!isChecked) return@setSafeToggleListener
        val cols = when (checkedId) {
            R.id.btnCol1 -> 1
            R.id.btnCol3 -> 3
            else -> 2
        }
        val orient = if (cols == 3 && !printState.isLandscape) PageOrientation.LANDSCAPE else printState.orientation
        if (cols != printState.columnCount || orient != printState.orientation) {
            printState = printState.copy(columnCount = cols, orientation = orient)
            syncStudioModalViews(modalBinding)
            renderNotesDocument()
        }
    }

    setSafeToggleListener(modalBinding.marginToggleGroup, "Change page margins") { checkedId, isChecked ->
        if (!isChecked) return@setSafeToggleListener
        val margin = when (checkedId) {
            R.id.btnMargin4 -> 4
            R.id.btnMargin14 -> 14
            else -> 8
        }
        if (margin != printState.marginMm) {
            printState = printState.copy(marginMm = margin)
            renderNotesDocument()
        }
    }

    setSafeToggleListener(modalBinding.lineSpacingToggleGroup, "Change line spacing") { checkedId, isChecked ->
        if (!isChecked) return@setSafeToggleListener
        val lineHeight = when (checkedId) {
            R.id.btnLineSpacing125 -> 1.25f
            R.id.btnLineSpacing16 -> 1.6f
            else -> 1.4f
        }
        if (lineHeight != printState.lineHeight) {
            printState = printState.copy(lineHeight = lineHeight)
            renderNotesDocument()
        }
    }

    setSafeToggleListener(modalBinding.inkToggleGroup, "Change PDF color mode") { checkedId, isChecked ->
        if (!isChecked) return@setSafeToggleListener
        val mode = when (checkedId) {
            R.id.btnInkEco -> InkMode.ECO_COLOR
            R.id.btnInkBw -> InkMode.PURE_BW
            else -> InkMode.FULL_COLOR
        }
        if (mode != printState.inkMode) {
            printState = printState.copy(inkMode = mode)
            renderNotesDocument()
        }
    }

    setSafeToggleListener(modalBinding.fontStyleToggleGroup, "Change notes typography") { checkedId, isChecked ->
        if (!isChecked) return@setSafeToggleListener
        val handwritten = checkedId == R.id.btnFontKalam
        if (handwritten != printState.useHandwrittenFont) {
            AppPreferences.setHandwrittenFontEnabled(this, handwritten)
            printState = printState.copy(useHandwrittenFont = handwritten)
            renderNotesDocument()
        }
    }

    setSafeToggleListener(modalBinding.pyqFilterToggleGroup, "Change PYQ filter mode") { checkedId, isChecked ->
        if (!isChecked) return@setSafeToggleListener
        val nextMode = when (checkedId) {
            R.id.btnPyqRepeatedVvi -> PyqFilterMode.REPEATED_VVI
            R.id.btnPyqUnique -> PyqFilterMode.UNIQUE_ONLY
            else -> PyqFilterMode.ALL
        }
        if (nextMode != printState.pyqFilterMode) {
            AppPreferences.setPyqFilterMode(this, nextMode)
            printState = printState.copy(pyqFilterMode = nextMode)
            renderNotesDocument()
        }
    }

    setSafeClickListener(modalBinding.btnFontMinus, "Decrease font size") {
        val next = (printState.fontSizePx - 0.5f).coerceIn(8.5f, 14.5f)
        printState = printState.copy(fontSizePx = next)
        syncStudioModalViews(modalBinding)
        renderNotesDocument()
    }
    setSafeClickListener(modalBinding.btnFontPlus, "Increase font size") {
        val next = (printState.fontSizePx + 0.5f).coerceIn(8.5f, 14.5f)
        printState = printState.copy(fontSizePx = next)
        syncStudioModalViews(modalBinding)
        renderNotesDocument()
    }
    modalBinding.seekFontSize.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
        override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
            if (!fromUser) return
            runUiSafely("Change PDF font size") {
                val nextSize = (8.5f + progress * 0.5f).coerceIn(8.5f, 14.5f)
                printState = printState.copy(fontSizePx = nextSize)
                modalBinding.tvFontSizeValue.text = PrintOptimizerManager.getReadabilityLabel(nextSize)
            }
        }
        override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
        override fun onStopTrackingTouch(seekBar: SeekBar?) {
            runUiSafely("Render PDF preview") { renderNotesDocument() }
        }
    })

    setSafeSwitchListener(modalBinding.switchHideAnswers, "Toggle answer visibility") { isChecked ->
        printState = printState.copy(hideAnswers = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.switchShowDiagrams, "Toggle diagrams") { isChecked ->
        printState = printState.copy(includeDiagrams = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.switchShowTables, "Toggle comparison tables") { isChecked ->
        printState = printState.copy(includeTables = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.switchShowTheory, "Toggle theory") { isChecked ->
        printState = printState.copy(includeTheory = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.switchShowVvi, "Toggle VVI callouts") { isChecked ->
        printState = printState.copy(includeVvi = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.switchShowObjectivePyqs, "Toggle objective PYQs") { isChecked ->
        printState = printState.copy(includeObjectivePyqs = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.switchShowShortPyqs, "Toggle short PYQs") { isChecked ->
        printState = printState.copy(includeShortPyqs = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.switchShowLongPyqs, "Toggle long PYQs") { isChecked ->
        printState = printState.copy(includeLongPyqs = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.switchShowExpected2027, "Toggle 2027 expected questions") { isChecked ->
        printState = printState.copy(includeExpected2027 = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.switchShowPageHeader, "Toggle page header and numbers") { isChecked ->
        printState = printState.copy(includePageHeader = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.cbIncludeFormulas, "Toggle formula cheat-sheet") { isChecked ->
        printState = printState.copy(includeFormulas = isChecked)
        renderNotesDocument()
    }
    setSafeSwitchListener(modalBinding.cbIncludeUnitsDimensions, "Toggle Physics units and constants") { isChecked ->
        printState = printState.copy(includeUnitsDimensions = isChecked)
        renderNotesDocument()
    }

    setSafeClickListener(modalBinding.btnPrintManagerPdf, "Open A4 print dialog") {
        AppPreferences.savePrintState(this, printState)
        dialog.dismiss()
        runWhenNotesReady { triggerPrintManagerExport() }
    }

    setSafeClickListener(modalBinding.btnSilentA4Pdf, "Download A4 PDF") {
        AppPreferences.savePrintState(this, printState)
        dialog.dismiss()
        runWhenNotesReady { triggerA4SaveExport() }
    }

    setSafeClickListener(modalBinding.btnShareNotesPdf, "Share Notes PDF") {
        AppPreferences.savePrintState(this, printState)
        dialog.dismiss()
        runWhenNotesReady { triggerA4ShareExport() }
    }

    dialog.setOnDismissListener {
        AppPreferences.savePrintState(this, printState)
        activeStudioBinding = null
        activeStudioDialog = null
    }

    dialog.show()
}


internal fun MainActivity.syncStudioModalViews(b: DialogPrintStudioBinding) {
    isSyncingStudioModal = true
    try {
        b.orientationToggleGroup.check(
            if (printState.isLandscape) R.id.btnOrientLandscape else R.id.btnOrientPortrait
        )
        b.btnCol3.isEnabled = printState.isLandscape
        b.btnCol3.alpha = if (printState.isLandscape) 1.0f else 0.45f
        b.colToggleGroup.check(
            when (printState.effectiveColumns) {
                1 -> R.id.btnCol1
                3 -> R.id.btnCol3
                else -> R.id.btnCol2
            }
        )
        b.inkToggleGroup.check(
            when (printState.inkMode) {
                InkMode.ECO_COLOR -> R.id.btnInkEco
                InkMode.PURE_BW -> R.id.btnInkBw
                InkMode.FULL_COLOR -> R.id.btnInkFull
            }
        )
        val fontProgress = ((printState.fontSizePx - 8.5f) * 2.0f).roundToInt().coerceIn(0, 12)
        b.seekFontSize.progress = fontProgress
        b.tvFontSizeValue.text = PrintOptimizerManager.getReadabilityLabel(printState.fontSizePx)

        b.marginToggleGroup.check(
            when (printState.marginMm) {
                4 -> R.id.btnMargin4
                14 -> R.id.btnMargin14
                else -> R.id.btnMargin8
            }
        )
        b.lineSpacingToggleGroup.check(
            when (printState.lineHeight) {
                1.25f -> R.id.btnLineSpacing125
                1.6f -> R.id.btnLineSpacing16
                else -> R.id.btnLineSpacing14
            }
        )
        b.fontStyleToggleGroup.check(
            if (printState.useHandwrittenFont) R.id.btnFontKalam else R.id.btnFontClean
        )
        b.pyqFilterToggleGroup.check(
            when (printState.pyqFilterMode) {
                PyqFilterMode.REPEATED_VVI -> R.id.btnPyqRepeatedVvi
                PyqFilterMode.UNIQUE_ONLY -> R.id.btnPyqUnique
                PyqFilterMode.ALL -> R.id.btnPyqAll
            }
        )

        b.switchHideAnswers.isChecked = printState.hideAnswers
        b.switchShowTheory.isChecked = printState.includeTheory
        b.switchShowDiagrams.isChecked = printState.includeDiagrams
        b.switchShowTables.isChecked = printState.includeTables
        b.switchShowVvi.isChecked = printState.includeVvi
        b.switchShowObjectivePyqs.isChecked = printState.includeObjectivePyqs
        b.switchShowShortPyqs.isChecked = printState.includeShortPyqs
        b.switchShowLongPyqs.isChecked = printState.includeLongPyqs
        b.switchShowExpected2027.isChecked = printState.includeExpected2027
        b.switchShowPageHeader.isChecked = printState.includePageHeader
        b.cbIncludeFormulas.isChecked = printState.includeFormulas
        b.cbIncludeUnitsDimensions.isChecked = printState.includeUnitsDimensions
    } finally {
        isSyncingStudioModal = false
    }
}


internal fun MainActivity.refreshSubjectSmartToolsVisibility() {
    val tools = activeStudioBinding ?: return
    val subjectId = activeSubjectSummary?.id
    val showPhysicsOrMath = subjectId == "physics" || subjectId == "mathematics"
    tools.layoutPhysicsMathTools.visibility = if (showPhysicsOrMath) View.VISIBLE else View.GONE
    tools.cbIncludeFormulas.visibility = if (showPhysicsOrMath) View.VISIBLE else View.GONE
    tools.cbIncludeUnitsDimensions.visibility = if (subjectId == "physics") View.VISIBLE else View.GONE
}


internal fun MainActivity.buildExportFileName(): String {
    val sub = activeSubject ?: return "BSEB_Notes_A4.pdf"
    val orient = if (printState.isLandscape) "Landscape" else "Portrait"
    return when (activeScope) {
        ExportScope.SINGLE -> "AbhyasOS_${sub.shortCode}_Ch${activeChapterId}_${orient}_A4.pdf"
        ExportScope.UNIT -> "AbhyasOS_${sub.shortCode}_${activeUnitId}_${orient}_A4.pdf"
        ExportScope.CUSTOM -> "AbhyasOS_${sub.shortCode}_Selected_${customSelectedChapterIds.size}Ch_${orient}_A4.pdf"
        ExportScope.BOOK -> "AbhyasOS_${sub.shortCode}_FullBook_${orient}_A4.pdf"
    }
}


internal fun MainActivity.triggerPrintManagerExport() {
    if (!notesDocumentReady || activeSubject?.chapters.isNullOrEmpty()) {
        showActionError("Select an available chapter before printing.")
        return
    }
    runUiSafely("Open A4 print dialog") {
        val jobName = buildExportFileName().removeSuffix(".pdf")
        PdfExportHelper.printWebView(this, binding.notesReaderStage.notesWebView, jobName, printState.isLandscape)
    }
}


internal fun MainActivity.triggerA4SaveExport() {
    if (!notesDocumentReady || activeSubject?.chapters.isNullOrEmpty()) {
        showActionError("Select an available chapter before downloading PDF.")
        return
    }
    val fileName = buildExportFileName()
    Toast.makeText(
        this,
        if (printState.studyMedium == StudyMedium.ENGLISH) {
            "Saving A4 PDF to Downloads/AbhyasOS/…"
        } else {
            "A4 PDF सीधे Downloads/AbhyasOS/ में सेव हो रहा है…"
        },
        Toast.LENGTH_SHORT
    ).show()
    PdfExportHelper.downloadWebViewPdfSilently(
        this,
        binding.notesReaderStage.notesWebView,
        fileName,
        printState.isLandscape,
        { savedPath ->
            Toast.makeText(
                this,
                "✓ Saved: $savedPath",
                Toast.LENGTH_LONG
            ).show()
        },
        { errorMsg ->
            showActionError(errorMsg)
        }
    )
}


internal fun MainActivity.triggerA4ShareExport() {
    if (!notesDocumentReady || activeSubject?.chapters.isNullOrEmpty()) {
        showActionError("Select an available chapter before sharing PDF.")
        return
    }
    val fileName = buildExportFileName()
    Toast.makeText(
        this,
        if (printState.studyMedium == StudyMedium.ENGLISH) {
            "Preparing Notes PDF to share…"
        } else {
            "शेयर करने के लिए नोट्स PDF तैयार हो रहा है…"
        },
        Toast.LENGTH_SHORT
    ).show()
    PdfExportHelper.shareWebViewPdf(
        this,
        binding.notesReaderStage.notesWebView,
        fileName,
        printState.isLandscape
    ) { errorMsg ->
        showActionError(errorMsg)
    }
}


internal fun MainActivity.runWhenNotesReady(action: () -> Unit) {
    if (activeTabId != R.id.nav_notes) switchTab(R.id.nav_notes)
    if (notesLevel != NotesLevel.READER) {
        showNotesLevel(NotesLevel.READER)
        if (!notesDocumentReady && activeSubjectSummary != null) {
            loadSelectedSubjectChapters()
        }
    }
    if (notesDocumentReady) {
        runUiSafely("Run Notes action", action)
    } else if (activeSubjectSummary == null) {
        showActionError("Notes are still loading. Please try again shortly.")
    } else {
        pendingNotesAction = action
        showActionError("Preparing the selected A4 document…")
    }
}


internal fun MainActivity.injectPickedImageIntoWebView(slotId: String, uri: Uri) {
    val hostActivity = this
    lifecycleScope.launch {
        try {
            val imageData = withContext(Dispatchers.IO) {
                val mime = contentResolver.getType(uri)?.lowercase(Locale.US)
                    ?.takeIf { it in setOf("image/png", "image/jpeg", "image/jpg", "image/webp") }
                    ?: throw IllegalArgumentException("Only PNG, JPEG, or WebP images are supported.")
                val bytes = contentResolver.openInputStream(uri)?.use { input ->
                    val buffer = ByteArrayOutputStream()
                    val chunk = ByteArray(8192)
                    var total = 0
                    while (true) {
                        val read = input.read(chunk)
                        if (read == -1) break
                        total += read
                        require(total <= MainActivity.MAX_DIAGRAM_IMAGE_BYTES) { "Image must be 8 MB or smaller." }
                        buffer.write(chunk, 0, read)
                    }
                    buffer.toByteArray()
                } ?: throw IllegalStateException("The selected image could not be opened.")
                mime to Base64.encodeToString(bytes, Base64.NO_WRAP)
            }
            if (isFinishing || isDestroyed) return@launch
            val dataUrl = "data:${imageData.first};base64,${imageData.second}"
            val jsSlot = JSONObject.quote(slotId)
            val jsUrl = JSONObject.quote(dataUrl)
            binding.notesReaderStage.notesWebView.evaluateJavascript(
                "if (window.replaceDiagramImage) window.replaceDiagramImage($jsSlot, $jsUrl);",
                null
            )
            Toast.makeText(hostActivity, "NCERT चित्र सफलतापूर्वक जोड़ा गया।", Toast.LENGTH_SHORT).show()
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e("MainActivity", "Could not load selected diagram image", ex)
            showActionError("Image could not be loaded. Choose an image no larger than 8 MB.")
        }
    }
}


internal fun MainActivity.dispatchTestLaunchJs(payloadJson: String) {
    runUiSafely("Launch practice test") {
        val quoted = JSONObject.quote(payloadJson)
        binding.testsWebView.evaluateJavascript(
            "if (window.startConfiguredTest) window.startConfiguredTest($quoted);",
            null
        )
    }
}


internal fun MainActivity.dispatchRevisionContextJs(subjectId: String, chapterId: Int) {
    runUiSafely("Open revision context") {
        val quotedSub = JSONObject.quote(subjectId)
        binding.revisionWebView.evaluateJavascript(
            "if (window.openRevisionContext) window.openRevisionContext($quotedSub, $chapterId);",
            null
        )
    }
}

