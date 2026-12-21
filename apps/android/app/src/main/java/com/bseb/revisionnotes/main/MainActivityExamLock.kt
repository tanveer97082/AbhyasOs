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
import kotlin.math.roundToInt


internal fun MainActivity.applyImmersiveExamSystemBars(hide: Boolean) {
    val controller = WindowInsetsControllerCompat(window, window.decorView)
    if (hide) {
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    } else {
        controller.show(WindowInsetsCompat.Type.systemBars())
    }
}


internal fun MainActivity.buildExamEnvironmentStatusJson(): String {
    var isOnline = false
    var networkType = "none"
    runCatching {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        if (cm != null) {
            val net = cm.activeNetwork
            val caps = if (net != null) cm.getNetworkCapabilities(net) else null
            if (caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) {
                isOnline = true
                networkType = when {
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
                    else -> "other"
                }
            }
        }
    }
    val dndGranted = runCatching {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        nm?.isNotificationPolicyAccessGranted == true
    }.getOrDefault(false)
    val dndActive = runCatching {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        val f = nm?.currentInterruptionFilter ?: NotificationManager.INTERRUPTION_FILTER_ALL
        f != NotificationManager.INTERRUPTION_FILTER_ALL && f != NotificationManager.INTERRUPTION_FILTER_UNKNOWN
    }.getOrDefault(false)
    val screenPinned = runCatching {
        val am = getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        am?.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
    }.getOrDefault(false)
    return JSONObject().apply {
        put("isOnline", isOnline)
        put("isOffline", !isOnline)
        put("networkType", networkType)
        put("dndGranted", dndGranted)
        put("dndActive", dndActive)
        put("isDndEnabled", dndActive)
        put("screenPinned", screenPinned)
        put("isScreenPinned", screenPinned)
        put("fullscreenActive", isExamLockActive)
        put("isImmersive", isExamLockActive)
        put("isLocked", isExamLockActive)
        put("isNativeAndroid", true)
    }.toString()
}


internal fun MainActivity.enterNativeExamLockMode(enableScreenPinning: Boolean, enableDnd: Boolean) {
    isExamLockActive = true
    applyExamModeUi(true)
    applyImmersiveExamSystemBars(true)
    if (enableDnd) {
        runCatching {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            if (nm != null && nm.isNotificationPolicyAccessGranted) {
                if (!dndModifiedForExam) {
                    previousDndFilter = nm.currentInterruptionFilter
                }
                nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS)
                dndModifiedForExam = true
            }
        }
    }
    if (enableScreenPinning) {
        runCatching {
            val am = getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
            val alreadyPinned = am?.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
            if (!alreadyPinned) {
                startLockTask()
            }
        }
    }
    val envJson = buildExamEnvironmentStatusJson()
    broadcastJsEvent(
        "if (typeof window.onNativeExamEnvStatus === 'function') window.onNativeExamEnvStatus(${JSONObject.quote(envJson)});"
    )
    dispatchNativeBridgeEvent("PROTECTION_STATE_CHANGED", envJson)
}


internal fun MainActivity.exitNativeExamLockMode() {
    val wasLocked = isExamLockActive
    isExamLockActive = false
    applyImmersiveExamSystemBars(false)
    runCatching {
        val am = getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        val isPinned = am?.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
        if (isPinned) {
            stopLockTask()
        }
    }
    if (dndModifiedForExam) {
        runCatching {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            if (nm != null && nm.isNotificationPolicyAccessGranted) {
                nm.setInterruptionFilter(previousDndFilter)
            }
        }
        dndModifiedForExam = false
    }
    if (wasLocked) {
        applyExamModeUi(false)
    }
    val envJson = buildExamEnvironmentStatusJson()
    broadcastJsEvent(
        "if (typeof window.onNativeExamEnvStatus === 'function') window.onNativeExamEnvStatus(${JSONObject.quote(envJson)});"
    )
    dispatchNativeBridgeEvent("PROTECTION_STATE_CHANGED", envJson)
}


internal fun MainActivity.applyExamModeUi(active: Boolean) {
    isExamModeActive = active
    updateTopBarVisibility()
    binding.bottomNav.visibility = if (active || isFullScreenReading || !isStudentChromeVisible()) View.GONE else View.VISIBLE
    if (active) {
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        applyImmersiveExamSystemBars(true)
        if (FloatingAiTutorService.isRunning) {
            floatingAiPausedForExam = true
            FloatingAiTutorService.stop(this)
        }
        inAppTutorDialog?.dismiss()
    } else {
        liveExamStatusBarOverride = null
        liveExamLightBarsOverride = null
        window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        stopNativeVoiceDictation(notifyJs = false)
        if (isExamLockActive) {
            exitNativeExamLockMode()
        } else {
            applyImmersiveExamSystemBars(false)
        }
        updateTopBarVisibility()
        updateKeepScreenAwake()
        if (floatingAiPausedForExam) {
            floatingAiPausedForExam = false
            if (AppPreferences.isFloatingAiBubbleEnabled(this) &&
                Settings.canDrawOverlays(this)
            ) {
                FloatingAiTutorService.start(this, "")
            }
        }
    }
}

