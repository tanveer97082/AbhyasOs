package com.abhyasos.prep

import android.Manifest
import android.annotation.SuppressLint
import android.app.Dialog
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.BitmapFactory
import java.io.ByteArrayOutputStream
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.Window
import android.view.WindowManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.lifecycle.lifecycleScope
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import kotlin.math.roundToInt


internal fun MainActivity.handleToggleFloatingAiTutor(initialText: String) {
    val canOverlay = Settings.canDrawOverlays(this)
    if (canOverlay) {
        if (FloatingAiTutorService.isRunning && initialText.isBlank()) {
            FloatingAiTutorService.stop(this)
            Toast.makeText(this, "Floating AI Tutor closed.", Toast.LENGTH_SHORT).show()
        } else {
            FloatingAiTutorService.start(this, initialText)
        }
        return
    }
    // Seamless in-app Floating AI Explainer sheet works immediately even before overlay permission
    showInAppFloatingAiTutor(initialText)
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.showInAppFloatingAiTutor(initialText: String) {
    val hostActivity = this
    if (isFinishing || isDestroyed) return
    val existing = inAppTutorDialog
    if (existing != null && existing.isShowing) {
        if (initialText.isNotBlank()) inAppTutorInput?.setText(initialText)
        return
    }

    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val pal = NativeThemePaletteResolver.resolve(this)
    val dp = resources.displayMetrics.density
    val pad = (14 * dp).roundToInt()

    val root = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(pal.panelBg)
        setPadding(pad, pad, pad, (20 * dp).roundToInt())
    }

    val header = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }
    val titleCol = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    val tvTitle = TextView(this).apply {
        text = "✦ Aasan Bhasha AI Tutor"
        setTextColor(pal.primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
        setTypeface(null, Typeface.BOLD)
    }
    val tvBadge = TextView(this).apply {
        text = OfflineAiTutorEngine.getEffectiveEngineLabel(hostActivity)
        setTextColor(pal.accentColor)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTypeface(null, Typeface.BOLD)
    }
    inAppTutorBadge = tvBadge
    titleCol.addView(tvTitle)
    titleCol.addView(tvBadge)

    val btnOnlineClass = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "🎓 AI Class" else "🎓 AI क्लास"
        contentDescription = getString(R.string.settings_online_ai_class_title)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
        setTextColor(pal.accentColor)
        strokeColor = ColorStateList.valueOf(pal.accentColor)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { marginEnd = (6 * dp).roundToInt() }
        setOnClickListener {
            inAppTutorDialog?.dismiss()
            startActivity(Intent(hostActivity, OnlineAiClassActivity::class.java))
        }
    }

    val btnSystemFloat = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "Float" else "फ़्लोट"
        contentDescription = getString(R.string.switch_floating_ai_bubble)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
        setTextColor(pal.primaryInk)
        strokeColor = ColorStateList.valueOf(pal.borderColor)
        setOnClickListener {
            pendingFloatingTutorText = inAppTutorInput?.text?.toString().orEmpty()
            if (!Settings.canDrawOverlays(hostActivity)) {
                val intent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:$packageName")
                )
                overlayPermissionLauncher.launch(intent)
            } else {
                inAppTutorDialog?.dismiss()
                FloatingAiTutorService.start(hostActivity, pendingFloatingTutorText)
            }
        }
    }
    header.addView(titleCol)
    header.addView(btnOnlineClass)
    header.addView(btnSystemFloat)

    val etInput = EditText(this).apply {
        hint = if (isEn) "Type a formula, derivation, or tap 📷 Scan / OCR..." else "कोई फॉर्मूला, डेरिवेशन या प्रश्न लिखें या 📷 Scan / OCR करें..."
        setText(initialText)
        minLines = 2
        maxLines = 4
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (8 * dp).roundToInt() }
    }
    inAppTutorInput = etInput

    val btnSelectArea = MaterialButton(this).apply {
        text = if (isEn) "✂️ Select Screen Area" else "✂️ स्क्रीन एरिया चुनें (Select Area)"
        contentDescription = getString(R.string.cd_floating_ai_select_area)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (8 * dp).roundToInt() }
        setOnClickListener {
            inAppTutorDialog?.dismiss()
            binding.root.postDelayed({ showScreenAreaCropOverlay() }, 120L)
        }
    }

    val btnRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (6 * dp).roundToInt() }
    }
    val btnScan = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = "📷 Scan / OCR"
        contentDescription = getString(R.string.cd_floating_ai_scan)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { marginEnd = (8 * dp).roundToInt() }
        setOnClickListener {
            showOcrSourcePicker(callbackId = "floating_tutor")
        }
    }
    val tvOut = TextView(this).apply {
        text = if (isEn) {
            "Tap ✂️ Select Screen Area to crop any question or formula on screen, or 📷 Scan / OCR, then tap 💡 Aasan Bhasha Mein Samjhao."
        } else {
            "स्क्रीन के किसी भी प्रश्न या फॉर्मूला को क्रॉप करने के लिए ✂️ Select Screen Area या 📷 Scan / OCR दबाएँ, फिर 💡 Aasan Bhasha Mein Samjhao दबाएँ।"
        }
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setLineSpacing(4f, 1.15f)
        setTextIsSelectable(true)
        setPadding((10 * dp).roundToInt(), (10 * dp).roundToInt(), (10 * dp).roundToInt(), (10 * dp).roundToInt())
    }
    inAppTutorOutput = tvOut

    val btnExplain = MaterialButton(this).apply {
        text = "💡 Aasan Bhasha Mein Samjhao"
        contentDescription = getString(R.string.cd_floating_ai_explain)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        setOnClickListener {
            val query = etInput.text?.toString().orEmpty()
            isEnabled = false
            tvOut.text = if (isEn) "⏳ Simplifying..." else "⏳ आसान भाषा में तैयार हो रहा है..."
            lifecycleScope.launch {
                val ans = OfflineAiTutorEngine.explainInAasanBhasha(
                    context = hostActivity,
                    rawText = query,
                    medium = AppPreferences.getStudyMedium(hostActivity)
                )
                if (!isFinishing && !isDestroyed) {
                    tvOut.text = ans
                    isEnabled = true
                }
            }
        }
    }
    btnRow.addView(btnScan)
    btnRow.addView(btnExplain)

    val ttsRates = floatArrayOf(0.85f, 1.0f, 1.25f)
    var ttsRateIdx = ttsRates.indices.minByOrNull { kotlin.math.abs(ttsRates[it] - AppPreferences.getTtsSpeechRate(this)) } ?: 1
    val ttsRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (6 * dp).roundToInt() }
    }
    lateinit var btnListenSheet: MaterialButton
    btnListenSheet = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "🔊 Listen Offline" else "🔊 Listen / सुनें"
        contentDescription = getString(R.string.cd_floating_ai_listen)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.4f)
            .apply { marginEnd = (6 * dp).roundToInt() }
        setOnClickListener {
            if (OfflineTtsManager.isSpeaking()) {
                OfflineTtsManager.stop()
                text = if (isEn) "🔊 Listen Offline" else "🔊 Listen / सुनें"
            } else {
                val toRead = tvOut.text?.toString().orEmpty().trim()
                    .ifBlank { etInput.text?.toString().orEmpty().trim() }
                if (toRead.isNotBlank()) {
                    text = if (isEn) "⏹ Stop Audio" else "⏹ रोकें (Stop)"
                    OfflineTtsManager.speak(hostActivity, toRead, "", ttsRates[ttsRateIdx]) { playing ->
                        if (!isFinishing && !isDestroyed) {
                            btnListenSheet.text = if (playing) {
                                if (isEn) "⏹ Stop Audio" else "⏹ रोकें (Stop)"
                            } else {
                                if (isEn) "🔊 Listen Offline" else "🔊 Listen / सुनें"
                            }
                        }
                    }
                }
            }
        }
    }
    val btnSpeedSheet = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = "⚡ ${ttsRates[ttsRateIdx]}x"
        contentDescription = getString(R.string.cd_floating_ai_speed)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 0.7f)
        setOnClickListener {
            ttsRateIdx = (ttsRateIdx + 1) % ttsRates.size
            val r = ttsRates[ttsRateIdx]
            OfflineTtsManager.setSpeechRate(hostActivity, r)
            text = "⚡ ${r}x"
        }
    }
    ttsRow.addView(btnListenSheet)
    ttsRow.addView(btnSpeedSheet)

    val scroll = ScrollView(this).apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            (230 * dp).roundToInt()
        ).apply { topMargin = (8 * dp).roundToInt() }
        addView(tvOut)
    }

    root.addView(header)
    root.addView(etInput)
    root.addView(btnSelectArea)
    root.addView(btnRow)
    root.addView(ttsRow)
    root.addView(scroll)

    val dialog = BottomSheetDialog(this).apply {
        setContentView(root)
        setOnDismissListener {
            OfflineTtsManager.stop()
            inAppTutorDialog = null
            inAppTutorInput = null
            inAppTutorOutput = null
            inAppTutorBadge = null
            updateBackCallbackState()
        }
    }
    inAppTutorDialog = dialog
    updateBackCallbackState()
    dialog.show()
}


internal fun MainActivity.showOcrSourcePicker(callbackId: String) {
    pendingOcrCallbackId = callbackId
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val urduReadyTag = if (UrduOcrHelper.isUrduModelReady(this)) "Offline Ready" else "~4.5 MB 1st time"
    val isSubjectiveAnswer = callbackId.startsWith("short_") || callbackId.startsWith("long_") || callbackId.startsWith("snap_flashcard")
    if (isSubjectiveAnswer) {
        val choices = arrayOf(
            if (isEn) "📷 Camera: Hindi + English (ML Kit OCR)" else "📷 कैमरा: हिंदी + इंग्लिश (ML Kit OCR)",
            if (isEn) "🖼 Gallery: Hindi + English (ML Kit OCR)" else "🖼 गैलरी: हिंदी + इंग्लिश (ML Kit OCR)",
            if (isEn) "📷 Camera: Urdu Nastaliq OCR ($urduReadyTag)" else "📷 कैमरा: उर्दू Nastaliq OCR ($urduReadyTag)",
            if (isEn) "🖼 Gallery: Urdu Nastaliq OCR ($urduReadyTag)" else "🖼 गैलरी: उर्दू Nastaliq OCR ($urduReadyTag)"
        )
        MaterialAlertDialogBuilder(this)
            .setTitle(if (isEn) "📷 Scan Handwritten / Printed Text (HI · EN · UR)" else "📷 हस्तलिखित / प्रिंटेड टेक्स्ट स्कैन (HI · EN · UR)")
            .setItems(choices) { _, which ->
                when (which) {
                    0 -> { pendingOcrUseUrdu = false; requestCameraAndLaunchOcr() }
                    1 -> { pendingOcrUseUrdu = false; ocrGalleryPickerLauncher.launch("image/*") }
                    2 -> { pendingOcrUseUrdu = true; requestCameraAndLaunchOcr() }
                    else -> { pendingOcrUseUrdu = true; ocrGalleryPickerLauncher.launch("image/*") }
                }
            }
            .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
            .show()
        return
    }
    val choices = arrayOf(
        if (isEn) "📷 Camera: Hindi + English (ML Kit OCR)" else "📷 कैमरा: हिंदी + इंग्लिश (ML Kit OCR)",
        if (isEn) "📱 Scan Current Screen / Notes Text" else "📱 वर्तमान स्क्रीन / नोट्स से टेक्स्ट स्कैन करें",
        if (isEn) "🖼 Gallery: Hindi + English (ML Kit OCR)" else "🖼 गैलरी: हिंदी + इंग्लिश (ML Kit OCR)",
        if (isEn) "📷 Camera: Urdu Nastaliq OCR ($urduReadyTag)" else "📷 कैमरा: उर्दू Nastaliq OCR ($urduReadyTag)",
        if (isEn) "🖼 Gallery: Urdu Nastaliq OCR ($urduReadyTag)" else "🖼 गैलरी: उर्दू Nastaliq OCR ($urduReadyTag)"
    )
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Scan Text (Hindi · English · Urdu OCR)" else "टेक्स्ट स्कैन करें (हिंदी · इंग्लिश · उर्दू OCR)")
        .setItems(choices) { _, which ->
            when (which) {
                0 -> { pendingOcrUseUrdu = false; requestCameraAndLaunchOcr() }
                1 -> { pendingOcrUseUrdu = false; captureActiveScreenForOcr() }
                2 -> { pendingOcrUseUrdu = false; ocrGalleryPickerLauncher.launch("image/*") }
                3 -> { pendingOcrUseUrdu = true; requestCameraAndLaunchOcr() }
                else -> { pendingOcrUseUrdu = true; ocrGalleryPickerLauncher.launch("image/*") }
            }
        }
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .show()
}


internal fun MainActivity.requestCameraAndLaunchOcr() {
    val hasPerm = ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) ==
        PackageManager.PERMISSION_GRANTED
    if (hasPerm) {
        launchCameraOcrCapture()
    } else {
        cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
    }
}


internal fun MainActivity.launchCameraOcrCapture() {
    runUiSafely("Open camera for OCR") {
        val dir = File(cacheDir, "ocr_captures").apply { mkdirs() }
        val outFile = File(dir, "ocr_${System.currentTimeMillis()}.jpg")
        val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", outFile)
        pendingOcrPhotoUri = uri
        ocrCameraLauncher.launch(uri)
    }
}


internal fun MainActivity.captureActiveScreenForOcr() {
    val targetView: View = when (activeTabId) {
        R.id.nav_notes -> notesWebView ?: binding.notesTabContainer
        R.id.nav_revision -> revisionWebView ?: binding.revisionTabContainer
        R.id.nav_tests -> testsWebView ?: binding.testsTabContainer
        else -> dashboardWebView ?: binding.dashboardWebViewContainer
    }
    val w = targetView.width
    val h = targetView.height
    if (w <= 0 || h <= 0) {
        Toast.makeText(this, "Current view is empty. Try Camera OCR instead.", Toast.LENGTH_SHORT).show()
        return
    }
    Toast.makeText(this, "🔍 Scanning current screen with ML Kit OCR...", Toast.LENGTH_SHORT).show()
    // Bitmap creation and view drawing can be expensive on low-end devices — do it off the UI thread.
    lifecycleScope.launch(Dispatchers.Default) {
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        // Draw the view onto the bitmap. targetView.draw() reads view state which must be consistent;
        // we capture it on Default dispatcher since the view is not being mutated here.
        targetView.draw(canvas)
        withContext(Dispatchers.Main) {
            lastOcrImageDataUrl = encodeBitmapPreviewDataUrl(bmp)
        }
        try {
            val text = MlKitOcrHelper.recognizeFromBitmap(bmp)
            deliverOcrRecognizedText(text)
        } catch (ex: Exception) {
            Log.e("MainActivity", "Screen OCR failed", ex)
            withContext(Dispatchers.Main) {
                showActionError("Could not recognize text on screen.")
            }
        } finally {
            if (!bmp.isRecycled) bmp.recycle()
        }
    }
}


internal fun MainActivity.encodeBitmapPreviewDataUrl(bitmap: Bitmap): String {
    return runCatching {
        val maxDim = 480f
        val scale = minOf(maxDim / bitmap.width.coerceAtLeast(1), maxDim / bitmap.height.coerceAtLeast(1), 1f)
        val targetW = (bitmap.width * scale).roundToInt().coerceAtLeast(1)
        val targetH = (bitmap.height * scale).roundToInt().coerceAtLeast(1)
        val scaled = if (scale < 1f) Bitmap.createScaledBitmap(bitmap, targetW, targetH, true) else bitmap
        try {
            val out = ByteArrayOutputStream()
            scaled.compress(Bitmap.CompressFormat.JPEG, 70, out)
            val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
            "data:image/jpeg;base64,$b64"
        } finally {
            if (scaled !== bitmap && !scaled.isRecycled) scaled.recycle()
        }
    }.getOrDefault("")
}


internal fun MainActivity.encodeUriPreviewDataUrl(uri: Uri): String {
    return runCatching {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        var sample = 1
        while (bounds.outWidth / sample > 480 || bounds.outHeight / sample > 480) sample *= 2
        val opts = BitmapFactory.Options().apply { inSampleSize = sample }
        val bmp = contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, opts) }
            ?: return@runCatching ""
        try {
            encodeBitmapPreviewDataUrl(bmp)
        } finally {
            if (!bmp.isRecycled) bmp.recycle()
        }
    }.getOrDefault("")
}


internal fun MainActivity.runSelectedOcrOnUri(uri: Uri) {
    if (pendingOcrUseUrdu) {
        runUrduOcrOnUri(uri)
    } else {
        runMlKitOcrOnUri(uri)
    }
}


internal fun MainActivity.runUrduOcrOnUri(uri: Uri) {
    val hostActivity = this
    val modelReady = UrduOcrHelper.isUrduModelReady(this)
    Toast.makeText(
        this,
        if (modelReady) "🔍 Scanning Urdu (Nastaliq) text offline..." else "⬇️ Downloading Urdu OCR model (urd.traineddata ~4.5 MB)...",
        Toast.LENGTH_LONG
    ).show()
    lifecycleScope.launch {
        try {
            lastOcrImageDataUrl = withContext(Dispatchers.IO) { encodeUriPreviewDataUrl(uri) }
            val text = UrduOcrHelper.recognizeUrduFromUri(hostActivity, uri) { statusMsg ->
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        Toast.makeText(hostActivity, statusMsg, Toast.LENGTH_SHORT).show()
                    }
                }
            }
            deliverOcrRecognizedText(text)
        } catch (ex: Exception) {
            Log.e("MainActivity", "Urdu OCR failed for uri $uri", ex)
            showActionError("Urdu OCR failed: ${ex.localizedMessage ?: "Check internet on first Urdu scan or try a clearer photo."}")
        }
    }
}


internal fun MainActivity.runMlKitOcrOnUri(uri: Uri) {
    val hostActivity = this
    Toast.makeText(this, "🔍 Reading Hindi/English text with ML Kit OCR...", Toast.LENGTH_SHORT).show()
    lifecycleScope.launch {
        try {
            lastOcrImageDataUrl = withContext(Dispatchers.IO) { encodeUriPreviewDataUrl(uri) }
            val text = MlKitOcrHelper.recognizeFromUri(hostActivity, uri)
            deliverOcrRecognizedText(text)
        } catch (ex: Exception) {
            Log.e("MainActivity", "ML Kit OCR failed for uri $uri", ex)
            showActionError("OCR could not read text from the image. Try a clearer photo.")
        }
    }
}


internal fun MainActivity.deliverOcrRecognizedText(recognized: String) {
    val hostActivity = this
    if (isFinishing || isDestroyed) return
    val clean = recognized.trim()
    val cbId = pendingOcrCallbackId
    val imageDataUrl = lastOcrImageDataUrl
    lastOcrImageDataUrl = ""
    if (clean.isEmpty()) {
        Toast.makeText(this, "No readable text detected. Try closer framing.", Toast.LENGTH_LONG).show()
        return
    }
    val isCustomTargetScan = cbId.startsWith("short_") || cbId.startsWith("long_") || cbId.startsWith("snap_flashcard")
    if (!isCustomTargetScan) {
        if (FloatingAiTutorService.isRunning) {
            FloatingAiTutorService.pushOcrText(this, clean)
        }
        if (inAppTutorDialog?.isShowing == true) {
            inAppTutorInput?.setText(clean)
            lifecycleScope.launch {
                val ans = OfflineAiTutorEngine.explainInAasanBhasha(
                    context = hostActivity,
                    rawText = clean,
                    medium = AppPreferences.getStudyMedium(hostActivity)
                )
                if (!isFinishing && !isDestroyed) {
                    inAppTutorOutput?.text = ans
                }
            }
        } else if ((cbId == "floating_tutor" || cbId == "screen_crop_tutor") && !FloatingAiTutorService.isRunning) {
            showInAppFloatingAiTutor(clean)
            if (cbId == "screen_crop_tutor") {
                inAppTutorOutput?.text = if (AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH) {
                    "⏳ Explaining selected screen area..."
                } else {
                    "⏳ चुने गए स्क्रीन हिस्से को आसान भाषा में समझाया जा रहा है..."
                }
                lifecycleScope.launch {
                    val ans = OfflineAiTutorEngine.explainInAasanBhasha(
                        context = hostActivity,
                        rawText = clean,
                        medium = AppPreferences.getStudyMedium(hostActivity)
                    )
                    if (!isFinishing && !isDestroyed) {
                        inAppTutorOutput?.text = ans
                    }
                }
            }
        }
    }
    val jsCb = JSONObject.quote(cbId)
    val jsText = JSONObject.quote(clean)
    broadcastJsEvent("if (window.onNativeOcrResult) window.onNativeOcrResult($jsCb, $jsText);")
    val ocrPayload = JSONObject().apply {
        put("callbackId", cbId)
        put("text", clean)
        put("imageDataUrl", imageDataUrl)
    }.toString()
    dispatchNativeBridgeEvent("OCR_RESULT", ocrPayload)
}


internal fun MainActivity.resolveActiveScreenCaptureView(): View {
    return when (activeTabId) {
        R.id.nav_notes -> {
            if (notesMode == NotesMode.A4_NOTES && notesLevel == NotesLevel.READER) {
                notesWebView ?: binding.rootContainer
            } else {
                binding.rootContainer
            }
        }
        R.id.nav_revision -> revisionWebView ?: binding.revisionTabContainer
        R.id.nav_tests -> testsWebView ?: binding.testsTabContainer
        else -> dashboardWebView ?: binding.dashboardWebViewContainer
    }
}


internal fun MainActivity.showScreenAreaCropOverlay() {
    if (isFinishing || isDestroyed) return
    screenCropDialog?.takeIf { it.isShowing }?.dismiss()

    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val dp = resources.displayMetrics.density
    val dialog = Dialog(this, android.R.style.Theme_Translucent_NoTitleBar)
    dialog.requestWindowFeature(Window.FEATURE_NO_TITLE)

    val overlayRoot = FrameLayout(this)
    val cropView = ScreenCropOverlayView(this).apply {
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        )
    }
    overlayRoot.addView(cropView)

    val hintText = TextView(this).apply {
        text = if (isEn) {
            "✂️ Drag box or corner handles over any question, formula or paragraph"
        } else {
            "✂️ प्रश्न, फॉर्मूला या पैराग्राफ़ पर बॉक्स को खींचें और आकार बदलें"
        }
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
        setTypeface(null, Typeface.BOLD)
        gravity = Gravity.CENTER
        setPadding((14 * dp).roundToInt(), (8 * dp).roundToInt(), (14 * dp).roundToInt(), (8 * dp).roundToInt())
        background = GradientDrawable().apply {
            cornerRadius = 10 * dp
            setColor(Color.argb(225, 15, 23, 42))
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), Color.argb(120, 255, 255, 255))
        }
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.TOP or Gravity.CENTER_HORIZONTAL
        ).apply {
            topMargin = (lastStatusBarTopInset + (12 * dp).roundToInt()).coerceAtLeast((22 * dp).roundToInt())
            marginStart = (16 * dp).roundToInt()
            marginEnd = (16 * dp).roundToInt()
        }
    }
    overlayRoot.addView(hintText)

    val actionBar = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding((10 * dp).roundToInt(), (8 * dp).roundToInt(), (10 * dp).roundToInt(), (8 * dp).roundToInt())
        background = GradientDrawable().apply {
            cornerRadius = 14 * dp
            setColor(Color.argb(235, 15, 23, 42))
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), Color.argb(90, 255, 255, 255))
        }
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
        ).apply {
            bottomMargin = (26 * dp).roundToInt()
        }
    }

    val btnCancel = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "Cancel" else "रद्द करें"
        setTextColor(Color.WHITE)
        strokeColor = ColorStateList.valueOf(Color.argb(140, 255, 255, 255))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { marginEnd = (8 * dp).roundToInt() }
        setOnClickListener { dialog.dismiss() }
    }
    val btnConfirm = MaterialButton(this).apply {
        text = if (isEn) "✓ Ask AI About Selection" else "✓ चयनित हिस्से को समझाएँ"
        setTextColor(Color.WHITE)
        backgroundTintList = ColorStateList.valueOf(Color.parseColor("#0F766E"))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
        setOnClickListener {
            val rect = cropView.getNormalizedSelection()
            dialog.dismiss()
            binding.root.postDelayed({
                captureCroppedScreenAreaAndRunOcr(rect.left, rect.top, rect.width(), rect.height())
            }, 90L)
        }
    }
    actionBar.addView(btnCancel)
    actionBar.addView(btnConfirm)
    overlayRoot.addView(actionBar)

    dialog.setContentView(overlayRoot)
    dialog.window?.apply {
        setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT)
        setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        WindowCompat.setDecorFitsSystemWindows(this, false)
        SystemBarInsets.applyDisplayCutoutMode(this)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            @Suppress("DEPRECATION")
            statusBarColor = Color.TRANSPARENT
        }
    }
    dialog.setOnDismissListener {
        screenCropDialog = null
        updateBackCallbackState()
    }
    screenCropDialog = dialog
    updateBackCallbackState()
    dialog.show()
}


internal fun MainActivity.captureCroppedScreenAreaAndRunOcr(
    leftRatio: Float,
    topRatio: Float,
    widthRatio: Float,
    heightRatio: Float
) {
    val hostActivity = this
    val rootView = binding.rootContainer
    val fullW = rootView.width
    val fullH = rootView.height
    if (fullW <= 0 || fullH <= 0) {
        Toast.makeText(this, "Screen view is not ready yet.", Toast.LENGTH_SHORT).show()
        return
    }

    val l = (leftRatio.coerceIn(0f, 0.95f) * fullW).roundToInt().coerceIn(0, fullW - 2)
    val t = (topRatio.coerceIn(0f, 0.95f) * fullH).roundToInt().coerceIn(0, fullH - 2)
    val cw = (widthRatio.coerceIn(0.05f, 1f) * fullW).roundToInt().coerceIn(24, fullW - l)
    val ch = (heightRatio.coerceIn(0.05f, 1f) * fullH).roundToInt().coerceIn(24, fullH - t)

    Toast.makeText(
        this,
        if (printState.studyMedium == StudyMedium.ENGLISH) "✂️ Reading selected area with OCR..." else "✂️ चुने गए हिस्से का OCR हो रहा है...",
        Toast.LENGTH_SHORT
    ).show()

    // Full-screen bitmap creation + view draw can be expensive — do it off the UI thread.
    lifecycleScope.launch(Dispatchers.Default) {
        val fullBmp = Bitmap.createBitmap(fullW, fullH, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(fullBmp)
        rootView.draw(canvas)
        val cropped = try {
            Bitmap.createBitmap(fullBmp, l, t, cw, ch)
        } catch (ex: Exception) {
            Log.e("MainActivity", "Crop bitmap creation failed", ex)
            if (!fullBmp.isRecycled) fullBmp.recycle()
            withContext(Dispatchers.Main) {
                showActionError("Could not crop selected screen area.")
            }
            return@launch
        }
        if (!fullBmp.isRecycled) fullBmp.recycle()

        val preferUrdu = (activeSubjectSummary?.id == "urdu" || activeLanguageSubject.prefValue == "urdu") &&
            UrduOcrHelper.isUrduModelReady(hostActivity)
        pendingOcrCallbackId = "screen_crop_tutor"

        try {
            val text = if (preferUrdu) {
                UrduOcrHelper.recognizeUrduFromBitmap(hostActivity, cropped)
            } else {
                MlKitOcrHelper.recognizeFromBitmap(cropped)
            }
            deliverOcrRecognizedText(text)
        } catch (ex: Exception) {
            Log.e("MainActivity", "Cropped screen area OCR failed", ex)
            withContext(Dispatchers.Main) {
                showActionError("Could not read text from the selected screen area.")
            }
        } finally {
            if (!cropped.isRecycled) cropped.recycle()
        }
    }
}


internal class ScreenCropOverlayView(context: Context) : View(context) {
    private val dp = context.resources.displayMetrics.density
    private val minBoxPx = 88f * dp
    private val touchSlopHandle = 26f * dp
    private val cropRect = RectF()
    private var initialized = false
    private var activeHandle = 0 // 0=none, 1=move, 2=tl, 3=tr, 4=bl, 5=br, 6=top, 7=bottom, 8=left, 9=right
    private var lastX = 0f
    private var lastY = 0f

    private val shadePaint = Paint().apply {
        color = Color.argb(155, 2, 6, 23)
        style = Paint.Style.FILL
    }
    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#38BDF8")
        style = Paint.Style.STROKE
        strokeWidth = 2.5f * dp
    }
    private val gridPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(95, 255, 255, 255)
        style = Paint.Style.STROKE
        strokeWidth = 1f * dp
    }
    private val handleFillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.FILL
    }
    private val handleStrokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#0F766E")
        style = Paint.Style.STROKE
        strokeWidth = 2.2f * dp
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (!initialized && w > 0 && h > 0) {
            cropRect.set(w * 0.12f, h * 0.24f, w * 0.88f, h * 0.56f)
            initialized = true
        }
    }

    fun getNormalizedSelection(): RectF {
        val w = width.coerceAtLeast(1).toFloat()
        val h = height.coerceAtLeast(1).toFloat()
        return RectF(
            (cropRect.left / w).coerceIn(0f, 1f),
            (cropRect.top / h).coerceIn(0f, 1f),
            (cropRect.right / w).coerceIn(0f, 1f),
            (cropRect.bottom / h).coerceIn(0f, 1f)
        )
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        // 4 dimmed regions around the clear crop selection
        canvas.drawRect(0f, 0f, w, cropRect.top, shadePaint)
        canvas.drawRect(0f, cropRect.bottom, w, h, shadePaint)
        canvas.drawRect(0f, cropRect.top, cropRect.left, cropRect.bottom, shadePaint)
        canvas.drawRect(cropRect.right, cropRect.top, w, cropRect.bottom, shadePaint)

        // Subtle rule-of-thirds guides inside selection
        val thirdW = cropRect.width() / 3f
        val thirdH = cropRect.height() / 3f
        canvas.drawLine(cropRect.left + thirdW, cropRect.top, cropRect.left + thirdW, cropRect.bottom, gridPaint)
        canvas.drawLine(cropRect.left + thirdW * 2f, cropRect.top, cropRect.left + thirdW * 2f, cropRect.bottom, gridPaint)
        canvas.drawLine(cropRect.left, cropRect.top + thirdH, cropRect.right, cropRect.top + thirdH, gridPaint)
        canvas.drawLine(cropRect.left, cropRect.top + thirdH * 2f, cropRect.right, cropRect.top + thirdH * 2f, gridPaint)

        // Crisp border
        canvas.drawRect(cropRect, borderPaint)

        // 8 drag handles (4 corners + 4 mid-edges)
        val rCorner = 9f * dp
        val rEdge = 6.5f * dp
        val cx = cropRect.centerX()
        val cy = cropRect.centerY()
        val corners = arrayOf(
            cropRect.left to cropRect.top,
            cropRect.right to cropRect.top,
            cropRect.left to cropRect.bottom,
            cropRect.right to cropRect.bottom
        )
        corners.forEach { (px, py) ->
            canvas.drawCircle(px, py, rCorner, handleFillPaint)
            canvas.drawCircle(px, py, rCorner, handleStrokePaint)
        }
        val edges = arrayOf(
            cx to cropRect.top,
            cx to cropRect.bottom,
            cropRect.left to cy,
            cropRect.right to cy
        )
        edges.forEach { (px, py) ->
            canvas.drawCircle(px, py, rEdge, handleFillPaint)
            canvas.drawCircle(px, py, rEdge, handleStrokePaint)
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        val x = event.x
        val y = event.y
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                lastX = x
                lastY = y
                activeHandle = hitTestHandle(x, y)
                return activeHandle != 0
            }
            MotionEvent.ACTION_MOVE -> {
                if (activeHandle == 0) return false
                val dx = x - lastX
                val dy = y - lastY
                lastX = x
                lastY = y
                applyDrag(dx, dy)
                invalidate()
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                activeHandle = 0
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    private fun dist(ax: Float, ay: Float, bx: Float, by: Float): Float {
        return kotlin.math.hypot((ax - bx).toDouble(), (ay - by).toDouble()).toFloat()
    }

    private fun hitTestHandle(x: Float, y: Float): Int {
        val cx = cropRect.centerX()
        val cy = cropRect.centerY()
        if (dist(x, y, cropRect.left, cropRect.top) <= touchSlopHandle) return 2
        if (dist(x, y, cropRect.right, cropRect.top) <= touchSlopHandle) return 3
        if (dist(x, y, cropRect.left, cropRect.bottom) <= touchSlopHandle) return 4
        if (dist(x, y, cropRect.right, cropRect.bottom) <= touchSlopHandle) return 5
        if (dist(x, y, cx, cropRect.top) <= touchSlopHandle) return 6
        if (dist(x, y, cx, cropRect.bottom) <= touchSlopHandle) return 7
        if (dist(x, y, cropRect.left, cy) <= touchSlopHandle) return 8
        if (dist(x, y, cropRect.right, cy) <= touchSlopHandle) return 9
        if (cropRect.contains(x, y)) return 1
        return 0
    }

    private fun applyDrag(dx: Float, dy: Float) {
        val maxW = width.toFloat()
        val maxH = height.toFloat()
        when (activeHandle) {
            1 -> {
                val rw = cropRect.width()
                val rh = cropRect.height()
                val nl = (cropRect.left + dx).coerceIn(0f, (maxW - rw).coerceAtLeast(0f))
                val nt = (cropRect.top + dy).coerceIn(0f, (maxH - rh).coerceAtLeast(0f))
                cropRect.set(nl, nt, nl + rw, nt + rh)
            }
            2 -> {
                cropRect.left = (cropRect.left + dx).coerceIn(0f, cropRect.right - minBoxPx)
                cropRect.top = (cropRect.top + dy).coerceIn(0f, cropRect.bottom - minBoxPx)
            }
            3 -> {
                cropRect.right = (cropRect.right + dx).coerceIn(cropRect.left + minBoxPx, maxW)
                cropRect.top = (cropRect.top + dy).coerceIn(0f, cropRect.bottom - minBoxPx)
            }
            4 -> {
                cropRect.left = (cropRect.left + dx).coerceIn(0f, cropRect.right - minBoxPx)
                cropRect.bottom = (cropRect.bottom + dy).coerceIn(cropRect.top + minBoxPx, maxH)
            }
            5 -> {
                cropRect.right = (cropRect.right + dx).coerceIn(cropRect.left + minBoxPx, maxW)
                cropRect.bottom = (cropRect.bottom + dy).coerceIn(cropRect.top + minBoxPx, maxH)
            }
            6 -> cropRect.top = (cropRect.top + dy).coerceIn(0f, cropRect.bottom - minBoxPx)
            7 -> cropRect.bottom = (cropRect.bottom + dy).coerceIn(cropRect.top + minBoxPx, maxH)
            8 -> cropRect.left = (cropRect.left + dx).coerceIn(0f, cropRect.right - minBoxPx)
            9 -> cropRect.right = (cropRect.right + dx).coerceIn(cropRect.left + minBoxPx, maxW)
        }
    }
}

