package com.abhyasos.prep

import android.app.NotificationManager
import android.content.Context
import android.app.ActivityManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject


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
    updateBackCallbackState()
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
    updateBackCallbackState()
    val envJson = buildExamEnvironmentStatusJson()
    broadcastJsEvent(
        "if (typeof window.onNativeExamEnvStatus === 'function') window.onNativeExamEnvStatus(${JSONObject.quote(envJson)});"
    )
    dispatchNativeBridgeEvent("PROTECTION_STATE_CHANGED", envJson)
}


internal fun MainActivity.applyExamModeUi(active: Boolean) {
    isExamModeActive = active
    updateTopBarVisibility()
    updateBackCallbackState()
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
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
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

