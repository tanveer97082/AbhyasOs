package com.abhyasos.prep

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import androidx.core.content.ContextCompat
import android.content.Intent
import android.content.pm.PackageManager
import android.app.ActivityManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.Manifest
import android.os.Build
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.android.material.dialog.MaterialAlertDialogBuilder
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
    postExamLockStatusNotification(true)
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
    postExamLockStatusNotification(false)
}

private const val CHANNEL_EXAM_LOCK = "abhyasos_exam_lock"
private const val NOTIFICATION_ID_EXAM_LOCK = 4044

private fun MainActivity.postExamLockStatusNotification(active: Boolean) = runCatching {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
        ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) return@runCatching
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return@runCatching
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        nm.createNotificationChannel(
            NotificationChannel(
                CHANNEL_EXAM_LOCK,
                getString(R.string.exam_lock_notification_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = getString(R.string.exam_lock_notification_channel_description)
            }
        )
    }
    if (active) {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val pi = PendingIntent.getActivity(
            this,
            NOTIFICATION_ID_EXAM_LOCK,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        nm.notify(
            NOTIFICATION_ID_EXAM_LOCK,
            NotificationCompat.Builder(this, CHANNEL_EXAM_LOCK)
                .setSmallIcon(R.drawable.ic_focus_shield_tile)
                .setContentTitle(getString(R.string.exam_lock_notification_title))
                .setContentText(getString(R.string.exam_lock_notification_text))
                .setContentIntent(pi)
                .setOngoing(true)
                .setSilent(true)
                .build()
        )
    } else {
        nm.cancel(NOTIFICATION_ID_EXAM_LOCK)
    }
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


    /**
     * Exit confirmation for a bare immersive exam lock (no live web test). An active
     * CBT / team test confirms exit through the portal itself, so this is only used
     * when the native lock is active without an in-flight test.
     */
    internal fun MainActivity.confirmExitExamLock() {
        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.cd_exit_exam_title)
            .setMessage(R.string.cd_exit_exam_message)
            .setPositiveButton(R.string.cd_exit_exam_yes) { _, _ ->
                exitNativeExamLockMode()
                updateBackCallbackState()
                runOnUiThread { binding.bottomNav.selectedItemId = R.id.nav_dashboard }
            }
            .setNegativeButton(R.string.cd_exit_exam_no) { _, _ ->
                updateBackCallbackState()
            }
            .setCancelable(false)
            .show()
    }

