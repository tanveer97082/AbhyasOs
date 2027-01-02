package com.abhyasos.prep

import android.annotation.SuppressLint
import android.app.Dialog
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.text.InputType
import android.text.TextUtils
import android.util.Base64
import android.util.Log
import android.util.TypedValue
import android.view.GestureDetector
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sqrt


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
    val diagramRects = ArrayList<Rect>()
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
                val stdSat = sqrt(maxOf(0.0, variance))
                if (meanSat > 0.32 && stdSat > 0.16) {
                    diagramRects.add(Rect(blockX, blockY, x1, y1))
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
        val chroma = (1.0 - abs(2.0 * lightness - 1.0)) * saturation
        val xVal = chroma * (1.0 - abs((hue / 60.0) % 2.0 - 1.0))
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
        val borderPaint = Paint().apply {
            style = Paint.Style.STROKE
            strokeWidth = 1f
            color = Color.argb(170, 255, 255, 255)
        }
        for (rect in diagramRects) {
            val dst = RectF(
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
    val dialog = Dialog(this, android.R.style.Theme_NoTitleBar)
    dialog.requestWindowFeature(Window.FEATURE_NO_TITLE)
    activeInAppPdfDialog = dialog
    updateBackCallbackState()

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
    val headerBaseH = dp(48)
    val header = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setBackgroundColor(topBarGlassBg)
        setPadding(dp(10), 0, dp(10), 0)
        elevation = dp(6).toFloat()
        layoutParams = FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, headerBaseH, Gravity.TOP)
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
        ellipsize = TextUtils.TruncateAt.END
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
    val btnPrev = makeCircleBtn("◀", wDp = 32, hDp = 34, textSp = 12f).apply {
        contentDescription = if (isEn) "Previous page" else "पिछला पेज"
    }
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
    val btnNext = makeCircleBtn("▶", wDp = 32, hDp = 34, textSp = 12f).apply {
        contentDescription = if (isEn) "Next page" else "अगला पेज"
    }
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
    val btnZoomOut = makeCircleBtn("−", wDp = 30, hDp = 34, textSp = 15f).apply {
        contentDescription = if (isEn) "Zoom out" else "ज़ूम घटाएं"
    }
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
    val btnZoomIn = makeCircleBtn("+", wDp = 30, hDp = 34, textSp = 15f).apply {
        contentDescription = if (isEn) "Zoom in" else "ज़ूम बढ़ाएं"
    }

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

    fun updateChromeControlsUi() {
        pageIndicatorTv.text = "${currentPage + 1} / $totalPages"
        pageIndicatorTv.contentDescription = "Page ${currentPage + 1} of $totalPages"
        zoomPctTv.text = "${(zoomFactor * 100).roundToInt()}%"
        zoomPctTv.contentDescription = "${(zoomFactor * 100).roundToInt()}% zoom"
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

    fun applyStageColorsAndSystemBars() {
        val stageBg = resolveStageBgColor()
        root.setBackgroundColor(stageBg)
        scrollV.setBackgroundColor(stageBg)
        dialog.window?.let { win ->
            val lightBars = isLightColorInt(stageBg)
            SystemBarInsets.applySystemBarColors(
                window = win,
                statusBarColor = stageBg,
                navigationBarColor = stageBg,
                lightStatusBars = lightBars,
                lightNavigationBars = lightBars
            )
        }
    }

    fun renderCurrentPage() {
        val safePage = currentPage.coerceIn(0, totalPages - 1)
        currentPage = safePage
        updateChromeControlsUi()
        pageImage.colorFilter = null
        applyStageColorsAndSystemBars()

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
                pageImage.contentDescription = "Page ${safePage + 1} of $totalPages"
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
        updateBackCallbackState()
    }

    dialog.setContentView(root)
    dialog.window?.let { win ->
        win.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT)
        win.setBackgroundDrawable(ColorDrawable(resolveStageBgColor()))
        WindowCompat.setDecorFitsSystemWindows(win, false)
        SystemBarInsets.applyDisplayCutoutMode(win)
    }
    ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
        val barsAndCutout = insets.getInsets(
            WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
        )
        val hp = header.layoutParams
        hp.height = headerBaseH + barsAndCutout.top
        header.layoutParams = hp
        header.setPadding(dp(10) + barsAndCutout.left, barsAndCutout.top, dp(10) + barsAndCutout.right, 0)

        val bp = bottomPill.layoutParams as FrameLayout.LayoutParams
        bp.bottomMargin = dp(14) + barsAndCutout.bottom
        bp.leftMargin = dp(8) + barsAndCutout.left
        bp.rightMargin = dp(8) + barsAndCutout.right
        bottomPill.layoutParams = bp

        pageImage.setPadding(
            dp(8) + barsAndCutout.left,
            dp(58) + barsAndCutout.top,
            dp(8) + barsAndCutout.right,
            dp(80) + barsAndCutout.bottom
        )
        insets
    }
    applyStageColorsAndSystemBars()
    dialog.show()
    ViewCompat.requestApplyInsets(root)
    renderCurrentPage()
}
