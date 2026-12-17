package com.bseb.revisionnotes

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Draggable Floating AI Explainer Window ("Aasan Bhasha Tutor") with SYSTEM_ALERT_WINDOW overlay:
 * - Minimizes to a draggable 🤖 bubble anywhere over Notes, E-Books, Revision, or Tests.
 * - Expands into a theme-synced floating explainer card with 📷 Scan / OCR and
 *   💡 Aasan Bhasha Mein Samjhao controls.
 */
class FloatingAiTutorService : Service() {

    private var windowManager: WindowManager? = null
    private var rootView: FrameLayout? = null
    private var bubbleView: TextView? = null
    private var panelView: LinearLayout? = null
    private var outputScrollView: ScrollView? = null
    private var inputField: EditText? = null
    private var outputView: TextView? = null
    private var engineBadgeView: TextView? = null
    private var explainBtnView: TextView? = null
    private var listenBtnView: TextView? = null
    private var speedBtnView: TextView? = null
    private var opacityBtnView: TextView? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var isMinimized: Boolean = false
    private var opacityStepIndex: Int = 0
    private val opacitySteps = floatArrayOf(1.0f, 0.88f, 0.74f)
    private val ttsSpeedSteps = floatArrayOf(0.85f, 1.0f, 1.25f)
    private var ttsSpeedIndex: Int = 1
    private var currentCardWidthPx: Int = 0
    private var currentOutputHeightPx: Int = 0
    private val urduRegex = Regex("[\\u0600-\\u06FF]")

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        isRunning = true
        windowManager = getSystemService(Context.WINDOW_SERVICE) as? WindowManager
    }

    /**
     * Promote to a real foreground service. Without this the bubble service is
     * a plain background service: Android 12+ blocks background startService
     * and the system kills the overlay without warning (bubble "disappears").
     * Must run promptly on every startForegroundService() call.
     */
    private fun promoteToForeground() {
        val channelId = "floating_ai_tutor"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "Floating AI Tutor",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps the floating tutor bubble alive while you study"
            }
            (getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)
                ?.createNotificationChannel(channel)
        }
        val openIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notification: Notification = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("Aasan Bhasha Tutor chal raha hai")
            .setContentText("Floating explainer is running. Tap to open AbhyasOS.")
            .setContentIntent(openIntent)
            .setOngoing(true)
            .build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }

        promoteToForeground()

        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return START_NOT_STICKY
        }

        if (rootView == null) {
            createAndAttachOverlay()
        } else {
            applyActiveTheme()
        }

        when (intent?.action) {
            ACTION_PUSH_OCR_TEXT -> {
                val scanned = intent.getStringExtra(EXTRA_TEXT).orEmpty().trim()
                if (scanned.isNotEmpty()) {
                    setMinimizedState(false)
                    inputField?.setText(scanned)
                    triggerExplain(scanned)
                }
            }
            ACTION_OPEN_WITH_TEXT -> {
                val prefill = intent.getStringExtra(EXTRA_TEXT).orEmpty().trim()
                setMinimizedState(false)
                if (prefill.isNotEmpty()) {
                    inputField?.setText(prefill)
                }
            }
            ACTION_REFRESH_THEME -> {
                applyActiveTheme()
            }
        }

        return START_NOT_STICKY
    }

    override fun onDestroy() {
        isRunning = false
        OfflineTtsManager.stop()
        serviceScope.cancel()
        rootView?.let { view ->
            runCatching { windowManager?.removeView(view) }
        }
        rootView = null
        super.onDestroy()
    }

    private fun dp(value: Float): Int = (value * resources.displayMetrics.density).roundToInt()

    private fun resolvePalette(): ThemePalette {
        val themeKey = AppPreferences.getResolvedThemeKey(this)
        val customAccentHex = AppPreferences.getCustomAccentHex(this)
        val customAccent = if (customAccentHex.isNotBlank()) runCatching { Color.parseColor(customAccentHex) }.getOrNull() else null

        val cardBg = when (themeKey) {
            "cyber", "high-contrast" -> Color.parseColor("#0B0B0F")
            "eye-shield" -> Color.parseColor("#12100C")
            "amoled", "forest" -> Color.parseColor("#0C0C0E")
            "midnight", "navy" -> Color.parseColor("#131C31")
            "sepia" -> Color.parseColor("#FBF6EA")
            "editorial" -> Color.parseColor("#FFFFFF")
            else -> Color.WHITE
        }
        val inputBg = when (themeKey) {
            "cyber", "high-contrast" -> Color.parseColor("#141419")
            "eye-shield" -> Color.parseColor("#1A1712")
            "amoled", "forest" -> Color.parseColor("#14161A")
            "midnight", "navy" -> Color.parseColor("#1B2742")
            "sepia" -> Color.parseColor("#EBE0C7")
            "editorial" -> Color.parseColor("#F3EFE8")
            else -> Color.parseColor("#F1F5F9")
        }
        val border = when (themeKey) {
            "cyber", "high-contrast" -> Color.parseColor("#FACC15")
            "eye-shield" -> Color.parseColor("#262118")
            "amoled", "forest" -> Color.parseColor("#1F1F23")
            "midnight", "navy" -> Color.parseColor("#1E293B")
            "sepia" -> Color.parseColor("#DFD1B4")
            "editorial" -> Color.parseColor("#E7E5E4")
            else -> Color.parseColor("#E2E8F0")
        }
        val ink = when (themeKey) {
            "cyber", "high-contrast", "amoled", "forest" -> Color.WHITE
            "eye-shield" -> Color.parseColor("#F5EFE6")
            "midnight", "navy" -> Color.parseColor("#F8FAFC")
            "sepia" -> Color.parseColor("#3B2F2F")
            "editorial" -> Color.parseColor("#1C1917")
            else -> Color.parseColor("#0F172A")
        }
        val muted = when (themeKey) {
            "cyber", "high-contrast" -> Color.parseColor("#E5E7EB")
            "eye-shield" -> Color.parseColor("#C9BDA6")
            "amoled", "forest" -> Color.parseColor("#A1A1AA")
            "midnight", "navy" -> Color.parseColor("#94A3B8")
            "sepia" -> Color.parseColor("#6B5748")
            "editorial" -> Color.parseColor("#57534E")
            else -> Color.parseColor("#475569")
        }
        val accent = customAccent ?: when (themeKey) {
            "cyber", "high-contrast" -> Color.parseColor("#FACC15")
            "eye-shield" -> Color.parseColor("#D97706")
            "amoled", "forest" -> Color.parseColor("#10B981")
            "midnight", "navy" -> Color.parseColor("#38BDF8")
            "sepia" -> Color.parseColor("#B45309")
            "editorial" -> Color.parseColor("#0F4C5C")
            else -> Color.parseColor("#2563EB")
        }
        return ThemePalette(cardBg, inputBg, border, ink, muted, accent)
    }

    private data class ThemePalette(
        val cardBg: Int,
        val inputBg: Int,
        val border: Int,
        val ink: Int,
        val muted: Int,
        val accent: Int
    )

    @SuppressLint("ClickableViewAccessibility", "SetTextI18n")
    private fun createAndAttachOverlay() {
        val wm = windowManager ?: return
        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = dp(18f)
            y = dp(110f)
        }
        layoutParams = params

        val container = FrameLayout(this)

        // 1. Minimized Draggable Bubble (✦)
        val bubble = TextView(this).apply {
            text = "✦"
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 23f)
            setTypeface(null, Typeface.BOLD)
            layoutParams = FrameLayout.LayoutParams(dp(54f), dp(54f))
            elevation = dp(8f).toFloat()
            visibility = View.GONE
        }
        attachDragTouchListener(bubble, onTap = { setMinimizedState(false) })
        bubbleView = bubble

        // 2. Expanded Draggable & Resizable Floating AI Explainer Card
        currentCardWidthPx = (resources.displayMetrics.widthPixels * 0.88f).roundToInt().coerceAtMost(dp(344f))
        currentOutputHeightPx = dp(185f)
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = FrameLayout.LayoutParams(currentCardWidthPx, FrameLayout.LayoutParams.WRAP_CONTENT)
            setPadding(dp(12f), dp(10f), dp(12f), dp(8f))
            elevation = dp(10f).toFloat()
            alpha = opacitySteps[opacityStepIndex]
        }

        // Header Bar (drag handle + engine status + opacity + minimize + close)
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
            setPadding(0, 0, 0, dp(8f))
        }
        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleTxt = TextView(this).apply {
            text = "✦ Aasan Bhasha Tutor"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTypeface(null, Typeface.BOLD)
            tag = "ink"
        }
        val badgeTxt = TextView(this).apply {
            text = OfflineAiTutorEngine.getStatus(this@FloatingAiTutorService).statusLabel
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
            setTypeface(null, Typeface.BOLD)
            tag = "muted"
        }
        engineBadgeView = badgeTxt
        titleCol.addView(titleTxt)
        titleCol.addView(badgeTxt)

        val btnOpacity = makeHeaderAction("◐") { cycleWindowOpacity() }
        opacityBtnView = btnOpacity
        val btnMin = makeHeaderAction("—") { setMinimizedState(true) }
        val btnClose = makeHeaderAction("✕") {
            AppPreferences.setFloatingAiBubbleEnabled(this, false)
            OfflineTtsManager.stop()
            stopSelf()
        }

        header.addView(titleCol)
        header.addView(btnOpacity)
        header.addView(btnMin)
        header.addView(btnClose)
        attachDragTouchListener(header, onTap = null)

        // Input Box
        val etInput = EditText(this).apply {
            hint = "प्रश्न, फॉर्मूला लिखें या 📷 Scan / 📋 Paste करें..."
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            minLines = 2
            maxLines = 4
            gravity = Gravity.TOP or Gravity.START
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(8f) }
        }
        inputField = etInput

        // Prominent Button: ✂️ Select Screen Area (Draggable Crop Overlay)
        val btnSelectArea = TextView(this).apply {
            text = "✂️ Select Screen Area"
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTypeface(null, Typeface.BOLD)
            setPadding(dp(10f), dp(9f), dp(10f), dp(9f))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(6f) }
            tag = "btn_crop"
            setOnClickListener {
                launchScreenAreaCropFromOverlay()
            }
        }

        // Action Buttons Row 1: 📷 OCR Scan / Capture + 📋 Paste Selected Text
        val captureRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(6f) }
        }

        val btnScan = TextView(this).apply {
            text = "📷 OCR Scan / Capture"
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
            setTypeface(null, Typeface.BOLD)
            setPadding(dp(9f), dp(8f), dp(9f), dp(8f))
            layoutParams = LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                1.15f
            ).apply { marginEnd = dp(6f) }
            tag = "btn_secondary"
            setOnClickListener {
                launchOcrFromOverlay()
            }
        }

        val btnPasteClip = TextView(this).apply {
            text = "📋 Paste / Clip"
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
            setTypeface(null, Typeface.BOLD)
            setPadding(dp(9f), dp(8f), dp(9f), dp(8f))
            layoutParams = LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                0.85f
            )
            tag = "btn_secondary"
            setOnClickListener {
                pasteClipboardIntoInput()
            }
        }

        captureRow.addView(btnScan)
        captureRow.addView(btnPasteClip)

        // Action Button Row 2: 💡 Aasan Bhasha Mein Samjhao
        val btnExplain = TextView(this).apply {
            text = "💡 Aasan Bhasha Mein Samjhao"
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.WHITE)
            setPadding(dp(10f), dp(9f), dp(10f), dp(9f))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(6f) }
            tag = "btn_primary"
            setOnClickListener {
                triggerExplain(etInput.text?.toString().orEmpty())
            }
        }
        explainBtnView = btnExplain

        // Action Row 3: Offline Voice Read-Aloud (🔊 Listen / सुनें) + Speed (0.85x / 1.0x / 1.25x)
        val savedRate = AppPreferences.getTtsSpeechRate(this)
        ttsSpeedIndex = ttsSpeedSteps.indices.minByOrNull { abs(ttsSpeedSteps[it] - savedRate) } ?: 1
        val ttsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(6f) }
        }
        val btnListen = TextView(this).apply {
            text = if (AppPreferences.getStudyMedium(this@FloatingAiTutorService) == StudyMedium.ENGLISH) {
                "🔊 Listen Offline"
            } else {
                "🔊 Listen / सुनें"
            }
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
            setTypeface(null, Typeface.BOLD)
            setPadding(dp(9f), dp(7f), dp(9f), dp(7f))
            layoutParams = LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                1.35f
            ).apply { marginEnd = dp(6f) }
            tag = "btn_secondary"
            setOnClickListener { toggleSpeakOutput() }
        }
        listenBtnView = btnListen

        val btnSpeed = TextView(this).apply {
            text = formatSpeedLabel(ttsSpeedSteps[ttsSpeedIndex])
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
            setTypeface(null, Typeface.BOLD)
            setPadding(dp(8f), dp(7f), dp(8f), dp(7f))
            layoutParams = LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                0.65f
            )
            tag = "btn_secondary"
            setOnClickListener { cycleTtsSpeed() }
        }
        speedBtnView = btnSpeed
        ttsRow.addView(btnListen)
        ttsRow.addView(btnSpeed)

        // Scrollable Output Box
        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                currentOutputHeightPx
            )
            tag = "output_box"
        }
        outputScrollView = scroll
        val tvOut = TextView(this).apply {
            text = if (AppPreferences.getStudyMedium(this@FloatingAiTutorService) == StudyMedium.ENGLISH) {
                "Tap 📷 OCR Scan / Capture, 📋 Paste copied PDF text, or type any tough NCERT formula, then tap 💡 Aasan Bhasha Mein Samjhao."
            } else {
                "किसी भी कठिन फॉर्मूला या प्रश्न को 📷 OCR Scan करें, 📋 कॉपी किया टेक्स्ट पेस्ट करें या लिखें, फिर 💡 Aasan Bhasha Mein Samjhao दबाएँ।"
            }
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
            setLineSpacing(dp(2f).toFloat(), 1.15f)
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            setTextIsSelectable(true)
            tag = "ink"
        }
        outputView = tvOut
        scroll.addView(tvOut)

        // Bottom Footer with Drag-to-Resize Handle (↘)
        val footer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dp(4f) }
        }
        val footerHint = TextView(this).apply {
            text = "Drag header to move · Drag ↘ to resize"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.8f)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            tag = "muted"
        }
        val resizeHandle = TextView(this).apply {
            text = "↘"
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTypeface(null, Typeface.BOLD)
            layoutParams = LinearLayout.LayoutParams(dp(30f), dp(26f))
            tag = "header_btn"
        }
        attachResizeTouchListener(resizeHandle)
        footer.addView(footerHint)
        footer.addView(resizeHandle)

        panel.addView(header)
        panel.addView(etInput)
        panel.addView(btnSelectArea)
        panel.addView(captureRow)
        panel.addView(btnExplain)
        panel.addView(ttsRow)
        panel.addView(scroll)
        panel.addView(footer)
        panelView = panel

        container.addView(bubble)
        container.addView(panel)
        rootView = container

        applyActiveTheme()
        try {
            wm.addView(container, params)
        } catch (ex: Exception) {
            Log.e(TAG, "Unable to attach floating AI tutor window", ex)
            Toast.makeText(this, "Overlay permission required for system floating window.", Toast.LENGTH_SHORT).show()
            stopSelf()
        }
    }

    private fun makeHeaderAction(label: String, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTypeface(null, Typeface.BOLD)
            layoutParams = LinearLayout.LayoutParams(dp(32f), dp(32f)).apply {
                marginStart = dp(4f)
            }
            tag = "header_btn"
            setOnClickListener { onClick() }
        }
    }

    private fun setMinimizedState(minimized: Boolean) {
        isMinimized = minimized
        bubbleView?.visibility = if (minimized) View.VISIBLE else View.GONE
        panelView?.visibility = if (minimized) View.GONE else View.VISIBLE
        val params = layoutParams ?: return
        params.flags = if (minimized) {
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        } else {
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        }
        runCatching { windowManager?.updateViewLayout(rootView, params) }
    }

    private fun applyActiveTheme() {
        val p = resolvePalette()
        bubbleView?.background = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(p.accent)
            setStroke(dp(2f), Color.WHITE)
        }
        panelView?.background = GradientDrawable().apply {
            cornerRadius = dp(14f).toFloat()
            setColor(p.cardBg)
            setStroke(dp(1.2f), p.border)
        }
        inputField?.apply {
            setTextColor(p.ink)
            setHintTextColor(p.muted)
            background = GradientDrawable().apply {
                cornerRadius = dp(10f).toFloat()
                setColor(p.inputBg)
                setStroke(dp(1f), p.border)
            }
        }
        engineBadgeView?.text = OfflineAiTutorEngine.getStatus(this).statusLabel

        fun themeChildren(v: View) {
            when (v.tag) {
                "ink" -> (v as? TextView)?.setTextColor(p.ink)
                "muted" -> (v as? TextView)?.setTextColor(p.muted)
                "header_btn" -> {
                    (v as? TextView)?.setTextColor(p.ink)
                    v.background = GradientDrawable().apply {
                        cornerRadius = dp(8f).toFloat()
                        setColor(p.inputBg)
                    }
                }
                "btn_primary" -> {
                    val lum = Color.red(p.accent) * 0.299 + Color.green(p.accent) * 0.587 + Color.blue(p.accent) * 0.114
                    (v as? TextView)?.setTextColor(if (lum > 165) Color.parseColor("#0F172A") else Color.WHITE)
                    v.background = GradientDrawable().apply {
                        cornerRadius = dp(9f).toFloat()
                        setColor(p.accent)
                    }
                }
                "btn_crop" -> {
                    (v as? TextView)?.setTextColor(p.ink)
                    v.background = GradientDrawable().apply {
                        cornerRadius = dp(9f).toFloat()
                        setColor(p.inputBg)
                        setStroke(dp(1.5f), p.accent)
                    }
                }
                "btn_secondary" -> {
                    (v as? TextView)?.setTextColor(p.ink)
                    v.background = GradientDrawable().apply {
                        cornerRadius = dp(9f).toFloat()
                        setColor(p.inputBg)
                        setStroke(dp(1f), p.border)
                    }
                }
                "output_box" -> {
                    v.background = GradientDrawable().apply {
                        cornerRadius = dp(10f).toFloat()
                        setColor(p.inputBg)
                        setStroke(dp(1f), p.border)
                    }
                }
            }
            if (v is android.view.ViewGroup) {
                for (i in 0 until v.childCount) {
                    themeChildren(v.getChildAt(i))
                }
            }
        }
        panelView?.let { themeChildren(it) }
    }

    private fun cycleWindowOpacity() {
        opacityStepIndex = (opacityStepIndex + 1) % opacitySteps.size
        val nextAlpha = opacitySteps[opacityStepIndex]
        panelView?.alpha = nextAlpha
        val pct = (nextAlpha * 100f).roundToInt()
        Toast.makeText(this, "Window Opacity: $pct%", Toast.LENGTH_SHORT).show()
    }

    private fun pasteClipboardIntoInput() {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        val clipText = cm?.primaryClip?.takeIf { it.itemCount > 0 }
            ?.getItemAt(0)?.coerceToText(this)?.toString().orEmpty().trim()
        if (clipText.isNotEmpty()) {
            inputField?.setText(clipText.take(600))
            Toast.makeText(this, "✓ Copied text pasted into AI Tutor", Toast.LENGTH_SHORT).show()
        } else {
            Toast.makeText(this, "Copy any text from Notes or PDF first, then tap Paste.", Toast.LENGTH_SHORT).show()
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun attachResizeTouchListener(handle: View) {
        var startWidth = 0
        var startHeight = 0
        var startRawX = 0f
        var startRawY = 0f

        handle.setOnTouchListener { _, event ->
            val panel = panelView ?: return@setOnTouchListener false
            val scroll = outputScrollView ?: return@setOnTouchListener false
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    startWidth = panel.width.takeIf { it > 0 } ?: currentCardWidthPx
                    startHeight = scroll.height.takeIf { it > 0 } ?: currentOutputHeightPx
                    startRawX = event.rawX
                    startRawY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - startRawX).roundToInt()
                    val dy = (event.rawY - startRawY).roundToInt()
                    val minW = dp(256f)
                    val maxW = (resources.displayMetrics.widthPixels * 0.94f).roundToInt()
                    val minH = dp(110f)
                    val maxH = (resources.displayMetrics.heightPixels * 0.48f).roundToInt().coerceAtLeast(dp(260f))
                    currentCardWidthPx = (startWidth + dx).coerceIn(minW, maxW)
                    currentOutputHeightPx = (startHeight + dy).coerceIn(minH, maxH)
                    (panel.layoutParams as? FrameLayout.LayoutParams)?.let { lp ->
                        lp.width = currentCardWidthPx
                        panel.layoutParams = lp
                    }
                    (scroll.layoutParams as? LinearLayout.LayoutParams)?.let { lp ->
                        lp.height = currentOutputHeightPx
                        scroll.layoutParams = lp
                    }
                    layoutParams?.let { wmLp ->
                        runCatching { windowManager?.updateViewLayout(rootView, wmLp) }
                    }
                    true
                }
                else -> false
            }
        }
    }

    private fun launchOcrFromOverlay() {
        val intent = Intent(this, MainActivity::class.java).apply {
            action = MainActivity.ACTION_TRIGGER_TUTOR_OCR
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        startActivity(intent)
    }

    private fun launchScreenAreaCropFromOverlay() {
        setMinimizedState(true)
        val intent = Intent(this, MainActivity::class.java).apply {
            action = MainActivity.ACTION_SELECT_SCREEN_AREA
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        startActivity(intent)
    }

    private fun formatSpeedLabel(rate: Float): String {
        return when {
            rate <= 0.9f -> "⚡ 0.85x"
            rate >= 1.15f -> "⚡ 1.25x"
            else -> "⚡ 1.0x"
        }
    }

    private fun cycleTtsSpeed() {
        ttsSpeedIndex = (ttsSpeedIndex + 1) % ttsSpeedSteps.size
        val nextRate = ttsSpeedSteps[ttsSpeedIndex]
        OfflineTtsManager.setSpeechRate(this, nextRate)
        speedBtnView?.text = formatSpeedLabel(nextRate)
        if (OfflineTtsManager.isSpeaking()) {
            val txt = outputView?.text?.toString().orEmpty()
            if (txt.isNotBlank()) {
                OfflineTtsManager.speak(this, txt, "", nextRate) { playing ->
                    updateListenButtonLabel(playing)
                }
            }
        }
    }

    private fun toggleSpeakOutput() {
        if (OfflineTtsManager.isSpeaking()) {
            OfflineTtsManager.stop()
            updateListenButtonLabel(false)
            return
        }
        val textToRead = outputView?.text?.toString().orEmpty().trim()
            .ifBlank { inputField?.text?.toString().orEmpty().trim() }
        if (textToRead.isBlank()) {
            Toast.makeText(this, "Nothing to read aloud yet.", Toast.LENGTH_SHORT).show()
            return
        }
        val rate = ttsSpeedSteps[ttsSpeedIndex]
        updateListenButtonLabel(true)
        OfflineTtsManager.speak(this, textToRead, "", rate) { playing ->
            updateListenButtonLabel(playing)
        }
    }

    private fun updateListenButtonLabel(isPlaying: Boolean) {
        val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
        listenBtnView?.text = if (isPlaying) {
            if (isEn) "⏹ Stop Audio" else "⏹ रोकें (Stop)"
        } else {
            if (isEn) "🔊 Listen Offline" else "🔊 Listen / सुनें"
        }
    }

    private fun applyScriptDirection(text: String) {
        val isUrdu = urduRegex.containsMatchIn(text)
        val dir = if (isUrdu) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
        inputField?.layoutDirection = dir
        outputView?.layoutDirection = dir
    }

    private fun triggerExplain(queryText: String) {
        val btn = explainBtnView
        val out = outputView
        val medium = AppPreferences.getStudyMedium(this)
        applyScriptDirection(queryText)
        OfflineTtsManager.stop()
        updateListenButtonLabel(false)
        btn?.isEnabled = false
        out?.text = if (medium == StudyMedium.ENGLISH) {
            "⏳ Simplifying into everyday language..."
        } else {
            "⏳ आसान भाषा में तैयार किया जा रहा है..."
        }
        serviceScope.launch {
            val result = OfflineAiTutorEngine.explainInAasanBhasha(
                context = this@FloatingAiTutorService,
                rawText = queryText,
                medium = medium
            )
            out?.text = result
            applyScriptDirection(result)
            engineBadgeView?.text = OfflineAiTutorEngine.getStatus(this@FloatingAiTutorService).statusLabel
            btn?.isEnabled = true
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun attachDragTouchListener(view: View, onTap: (() -> Unit)?) {
        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f
        var moved = false

        view.setOnTouchListener { _, event ->
            val params = layoutParams ?: return@setOnTouchListener false
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    touchX = event.rawX
                    touchY = event.rawY
                    moved = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - touchX).roundToInt()
                    val dy = (event.rawY - touchY).roundToInt()
                    if (abs(dx) > 6 || abs(dy) > 6) moved = true
                    params.x = (initialX + dx).coerceIn(0, resources.displayMetrics.widthPixels - dp(48f))
                    params.y = (initialY + dy).coerceIn(dp(24f), resources.displayMetrics.heightPixels - dp(64f))
                    runCatching { windowManager?.updateViewLayout(rootView, params) }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!moved) onTap?.invoke()
                    true
                }
                else -> false
            }
        }
    }

    companion object {
        private const val TAG = "FloatingAiTutorService"
        private const val NOTIFICATION_ID = 4211
        const val ACTION_START = "com.bseb.revisionnotes.action.FLOATING_AI_START"
        const val ACTION_STOP = "com.bseb.revisionnotes.action.FLOATING_AI_STOP"
        const val ACTION_OPEN_WITH_TEXT = "com.bseb.revisionnotes.action.FLOATING_AI_OPEN_TEXT"
        const val ACTION_PUSH_OCR_TEXT = "com.bseb.revisionnotes.action.FLOATING_AI_PUSH_OCR"
        const val ACTION_REFRESH_THEME = "com.bseb.revisionnotes.action.FLOATING_AI_REFRESH_THEME"
        const val EXTRA_TEXT = "extra_tutor_text"

        @Volatile
        var isRunning: Boolean = false
            private set

        fun start(context: Context, initialText: String = "") {
            if (!AppPreferences.isFeatureEnabledCached(context, "ai_tutor")) {
                Log.w(TAG, "FloatingAiTutorService start blocked: ai_tutor is restricted")
                return
            }
            val intent = Intent(context, FloatingAiTutorService::class.java).apply {
                action = if (initialText.isNotBlank()) ACTION_OPEN_WITH_TEXT else ACTION_START
                if (initialText.isNotBlank()) putExtra(EXTRA_TEXT, initialText)
            }
            runCatching { ContextCompat.startForegroundService(context, intent) }
                .onFailure { Log.w(TAG, "Could not start FloatingAiTutorService", it) }
        }

        fun stop(context: Context) {
            if (!isRunning) return
            runCatching {
                context.stopService(Intent(context, FloatingAiTutorService::class.java))
            }.onFailure { Log.w(TAG, "Could not stop FloatingAiTutorService", it) }
        }

        fun pushOcrText(context: Context, recognizedText: String) {
            if (!isRunning) return
            val intent = Intent(context, FloatingAiTutorService::class.java).apply {
                action = ACTION_PUSH_OCR_TEXT
                putExtra(EXTRA_TEXT, recognizedText)
            }
            runCatching { ContextCompat.startForegroundService(context, intent) }
                .onFailure { Log.w(TAG, "Could not push OCR text to FloatingAiTutorService", it) }
        }

        fun refreshThemeIfRunning(context: Context) {
            if (!isRunning) return
            val intent = Intent(context, FloatingAiTutorService::class.java).apply {
                action = ACTION_REFRESH_THEME
            }
            runCatching { ContextCompat.startForegroundService(context, intent) }
                .onFailure { Log.w(TAG, "Could not refresh FloatingAiTutorService theme", it) }
        }
    }
}
