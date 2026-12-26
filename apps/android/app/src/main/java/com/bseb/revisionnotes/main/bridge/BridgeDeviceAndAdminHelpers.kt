package com.bseb.revisionnotes

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.WebView
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

internal fun MainActivity.bridgeEnableUninstallProtection(
    hostWebView: WebView,
    adminPinHash: String,
    approvalUid: String
) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val cleanHash = adminPinHash.trim().lowercase(Locale.US)
    if (!cleanHash.matches(Regex("^[0-9a-f]{64}$"))) return
    val cleanUid = approvalUid.trim()
    if (cleanUid.isNotEmpty() && !cleanUid.matches(Regex("^[a-zA-Z0-9_-]{1,128}$"))) return
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        try {
            EncryptedAuthPrefs.openEncryptedPrefsSafely(this, "abhyasos_uninstall_guard")?.edit()
                ?.putString("admin_pin_hash", cleanHash)
                ?.putString("approval_uid", cleanUid)
                ?.apply()
        } catch (_: Exception) {
            // Encrypted storage unavailable — ignore cleanly.
        }
    }
}

private fun MainActivity.showUninstallReleasedNotification() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
        ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.POST_NOTIFICATIONS
        ) != PackageManager.PERMISSION_GRANTED
    ) {
        return
    }
    try {
        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channelId = "abhyasos_security"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            notificationManager.createNotificationChannel(
                NotificationChannel(
                    channelId,
                    "AbhyasOS Security",
                    NotificationManager.IMPORTANCE_HIGH
                )
            )
        }
        val notification = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("🎓 Uninstall Protection Removed")
            .setContentText("Target completed / approved by Admin — you can now manage or uninstall AbhyasOS freely.")
            .setStyle(
                NotificationCompat.BigTextStyle().bigText(
                    "Target completed / approved by Admin — uninstall protection has been removed. " +
                        "You can now manage or uninstall the app freely."
                )
            )
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .build()
        notificationManager.notify(7301, notification)
    } catch (_: Exception) {
        // Notification permission may be denied — the in-app popup still shows.
    }
}

private suspend fun MainActivity.verifyServerUninstallApproval(): Boolean = withContext(Dispatchers.IO) {
    val user = GoogleSignInManager.currentUser(this@verifyServerUninstallApproval) ?: return@withContext false
    val uid = user.uid.trim()
    if (!uid.matches(Regex("^[a-zA-Z0-9_-]{1,128}$"))) return@withContext false
    val projectId = BuildConfig.FIREBASE_PROJECT_ID.trim()
    if (projectId.isBlank()) return@withContext false
    val idToken = GoogleSignInManager.ensureFreshIdToken(this@verifyServerUninstallApproval) ?: return@withContext false
    val urlStr = "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents/users/$uid/security_control/uninstall_lock"
    val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
        requestMethod = "GET"
        setRequestProperty("Authorization", "Bearer $idToken")
        connectTimeout = 8000
        readTimeout = 8000
    }
    try {
        if (conn.responseCode !in 200..299) return@withContext false
        val text = conn.inputStream?.bufferedReader()?.use { it.readText() }.orEmpty()
        val fields = JSONObject(text).optJSONObject("fields") ?: return@withContext false
        val status = fields.optJSONObject("status")?.optString("stringValue").orEmpty()
        status == "approved" || status == "admin_released"
    } catch (_: Exception) {
        false
    } finally {
        conn.disconnect()
    }
}

internal fun MainActivity.bridgeReleaseUninstallProtection(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    lifecycleScope.launch(Dispatchers.IO) {
        val serverApproved = runCatching { verifyServerUninstallApproval() }.getOrDefault(false)
        if (!serverApproved) return@launch
        withContext(Dispatchers.Main) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return@withContext
            runCatching {
                showUninstallReleasedNotification()
                val envJson = buildExamEnvironmentStatusJson()
                dispatchNativeBridgeEvent("PROTECTION_STATE_CHANGED", envJson)
                broadcastJsEvent("if (typeof window.refreshDashboard === 'function') window.refreshDashboard();")
            }
        }
    }
}

internal fun MainActivity.bridgeGetDigitalWellbeingReport(hostWebView: WebView): String {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
    return try {
        val shieldBlocked = buildSet {
            if (AppPreferences.isBlockInstaReelsEnabled(this@bridgeGetDigitalWellbeingReport)) {
                add("com.instagram.android")
            }
            if (AppPreferences.isBlockYtShortsEnabled(this@bridgeGetDigitalWellbeingReport) ||
                AppPreferences.isBlockYtEntertainmentEnabled(this@bridgeGetDigitalWellbeingReport)
            ) {
                add("com.google.android.youtube")
            }
        }
        DigitalWellbeingAnalyzer.buildReportJson(this, shieldBlocked)
    } catch (_: Exception) {
        "{}"
    }
}

internal fun MainActivity.bridgeGetDeviceOemInfo(hostWebView: WebView): String {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
    return try {
        val manufacturer = Build.MANUFACTURER ?: ""
        val brand = Build.BRAND ?: ""
        val model = Build.MODEL ?: ""
        val haystack = (manufacturer + " " + brand + " " + model).lowercase(Locale.US)
        val pm = packageManager
        fun storeInstalled(pkg: String): Boolean = try {
            pm.getPackageInfo(pkg, 0)
            true
        } catch (_: Exception) {
            false
        }
        val (oemKey, storeName, storePackage) = when {
            haystack.contains("iqoo") || haystack.contains("vivo") ->
                Triple("vivo", "Vivo V-Appstore", "com.bbk.appstore")
            haystack.contains("xiaomi") || haystack.contains("redmi") || haystack.contains("poco") ->
                Triple("xiaomi", "Xiaomi GetApps", "com.xiaomi.mipicks")
            haystack.contains("samsung") ->
                Triple("samsung", "Samsung Galaxy Store", "com.sec.android.app.samsungapps")
            haystack.contains("oppo") || haystack.contains("realme") ||
                haystack.contains("oneplus") || haystack.contains("one plus") ->
                Triple(
                    "oppo_realme_oneplus",
                    "Oppo / Realme App Market",
                    if (storeInstalled("com.heytap.market")) "com.heytap.market" else "com.oppo.market"
                )
            else -> Triple("indus", "Indus Appstore", "com.indus.appstore")
        }
        JSONObject().apply {
            put("manufacturer", manufacturer)
            put("brand", brand)
            put("model", model)
            put("oemKey", oemKey)
            put("storeName", storeName)
            put("storePackage", storePackage)
            put("storeInstalled", storeInstalled(storePackage))
            put("deepLink", "market://details?id=com.abhyasos.prep")
        }.toString()
    } catch (_: Exception) {
        "{}"
    }
}

internal fun MainActivity.bridgeOpenOemStoreUpdate(
    hostWebView: WebView,
    storePackage: String,
    storeDeepLink: String
) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val allowedStorePackages = setOf(
        "com.bbk.appstore",
        "com.xiaomi.mipicks",
        "com.sec.android.app.samsungapps",
        "com.heytap.market",
        "com.oppo.market",
        "com.indus.appstore",
        "com.android.vending"
    )
    val pkg = storePackage.trim().takeIf { it in allowedStorePackages }.orEmpty()
    val rawLink = storeDeepLink.trim().take(300)
    val parsedUri = runCatching { Uri.parse(rawLink) }.getOrNull()
    val scheme = parsedUri?.scheme?.lowercase(Locale.US).orEmpty()
    val host = parsedUri?.host?.lowercase(Locale.US).orEmpty()
    val safeLink = when {
        scheme == "market" && rawLink.startsWith("market://details?id=com.abhyasos", ignoreCase = true) -> rawLink
        scheme == "https" && host in setOf(
            "play.google.com",
            "github.com",
            "apps.samsung.com",
            "appstore.indusos.com",
            "www.indusappstore.com",
            "indusappstore.com",
            "galaxystore.samsung.com"
        ) -> rawLink
        else -> "https://github.com/tanveer97082/AbhyasOs/releases"
    }
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        var opened = false
        if (pkg.isNotEmpty()) {
            try {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(safeLink))
                intent.setPackage(pkg)
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(intent)
                opened = true
            } catch (_: Exception) {
                opened = false
            }
        }
        if (!opened) {
            try {
                startActivity(
                    Intent(Intent.ACTION_VIEW, Uri.parse(safeLink))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            } catch (_: Exception) {
                try {
                    startActivity(
                        Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse("https://github.com/tanveer97082/AbhyasOs/releases")
                        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    )
                } catch (_: Exception) {
                    // No handler available — GitHub OTA in-app remains the path.
                }
            }
        }
    }
}

internal fun MainActivity.bridgeOpenPhoneFocusSettings(hostWebView: WebView) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
        var openedWellbeing = false
        try {
            val focusIntent = Intent().setClassName(
                "com.google.android.apps.wellbeing",
                "com.google.android.apps.wellbeing.focusmode.ui.FocusModeActivity"
            )
            focusIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(focusIntent)
            openedWellbeing = true
        } catch (_: Exception) {
            openedWellbeing = try {
                val wellbeingIntent =
                    packageManager.getLaunchIntentForPackage("com.google.android.apps.wellbeing")
                if (wellbeingIntent != null) {
                    wellbeingIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(wellbeingIntent)
                    true
                } else {
                    false
                }
            } catch (_: Exception) {
                false
            }
        }
        if (!openedWellbeing) {
            val fallbackActions = listOf(
                Settings.ACTION_ZEN_MODE_PRIORITY_SETTINGS,
                Settings.ACTION_USAGE_ACCESS_SETTINGS,
                Settings.ACTION_SOUND_SETTINGS,
                Settings.ACTION_SETTINGS
            )
            for (action in fallbackActions) {
                try {
                    startActivity(
                        Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    )
                    break
                } catch (_: Exception) {
                    // Try the next native settings fallback.
                }
            }
        }
    }
}

internal fun MainActivity.bridgeGetFirebaseIdTokenAsync(hostWebView: WebView, callbackId: String?) {
    if (!isTrustedBridgeWebViewSync(hostWebView)) return
    val cached = EncryptedAuthPrefs.getString(this, AppPreferences.KEY_GOOGLE_ID_TOKEN)
    val expiryMs = EncryptedAuthPrefs.getLong(this, AppPreferences.KEY_GOOGLE_EXPIRY_MS)
    if (cached.isNotBlank() && expiryMs > System.currentTimeMillis() + 60_000L) {
        resolveBridgePromise(hostWebView, callbackId, cached)
        return
    }
    lifecycleScope.launch(Dispatchers.IO) {
        val fresh = runCatching {
            withTimeoutOrNull(5_000L) {
                GoogleSignInManager.ensureFreshIdToken(this@bridgeGetFirebaseIdTokenAsync)
            }.orEmpty()
        }.getOrDefault(cached)
        resolveBridgePromise(hostWebView, callbackId, fresh.ifBlank { cached })
    }
}

internal fun MainActivity.bridgeSyncWidgetTargetProgress(doneCount: Int) {
    val todayKey = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("Asia/Kolkata")
    }.format(Date())
    AppPreferences.setWidgetTargetDoneCount(this, todayKey, doneCount.coerceIn(0, 100))
}

internal fun MainActivity.bridgeRunVerifiedAdminAction(
    hostWebView: WebView,
    confirmTitle: String,
    confirmMessage: String,
    positiveLabel: String,
    onCancelled: (() -> Unit)? = null,
    action: () -> Unit
) {
    if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) {
        onCancelled?.invoke()
        return
    }
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) {
            onCancelled?.invoke()
            return@runOnUiThread
        }
        if (!GoogleSignInManager.isAdmin(this)) {
            showActionError("Admin access denied.")
            onCancelled?.invoke()
            return@runOnUiThread
        }
        confirmSensitiveBridgeAction(
            webView = hostWebView,
            requiredTabId = R.id.nav_dashboard,
            title = confirmTitle,
            message = confirmMessage,
            positiveLabel = positiveLabel,
            onCancelled = onCancelled
        ) {
            if (GoogleSignInManager.isAdmin(this)) {
                action()
            } else {
                showActionError("Admin access denied.")
                onCancelled?.invoke()
            }
        }
    }
}

internal fun MainActivity.bridgeSetFeatureGrantJson(
    hostWebView: WebView,
    uid: String?,
    featureId: String?,
    mode: String?
) {
    val cleanUid = uid.orEmpty().trim()
    val cleanFeat = featureId.orEmpty().trim()
    val cleanMode = mode.orEmpty().trim().lowercase(Locale.US).ifBlank { "default" }
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "Update Feature Access",
        confirmMessage = "Set $cleanFeat to \"$cleanMode\" for this user?",
        positiveLabel = "Confirm"
    ) {
        lifecycleScope.launch {
            AdminPanelManager.setFeatureGrant(this@bridgeSetFeatureGrantJson, cleanUid, cleanFeat, cleanMode)
        }
    }
}

internal fun MainActivity.bridgeRequestOwnDataDeletion(hostWebView: WebView, reason: String?) {
    runOnUiThread {
        if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
        lifecycleScope.launch {
            val res = AdminPanelManager.requestOwnDataDeletion(this@bridgeRequestOwnDataDeletion, reason.orEmpty())
            val payload = res.getOrElse {
                JSONObject().put("ok", false).put(
                    "error",
                    AdminPanelManager.formatFirestoreErrorForUi(it, "Deletion request failed.")
                ).toString()
            }
            if (!isFinishing && !isDestroyed) {
                broadcastJsEvent("if (window.onNativeDeletionRequestResult) window.onNativeDeletionRequestResult(${JSONObject.quote(payload)});")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminProcessDeletionRequest(hostWebView: WebView, targetUid: String?) {
    val cleanUid = targetUid.orEmpty().trim()
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "Process Data Deletion",
        confirmMessage = "Permanently delete all cloud data for user $cleanUid?",
        positiveLabel = "Delete All"
    ) {
        lifecycleScope.launch {
            val res = AdminPanelManager.processDeletionRequest(this@bridgeAdminProcessDeletionRequest, cleanUid)
            val payload = res.fold(
                onSuccess = { cnt ->
                    JSONObject().put("ok", true).put("uid", cleanUid).put("deletedDocs", cnt).toString()
                },
                onFailure = { ex ->
                    JSONObject().put("ok", false).put("uid", cleanUid)
                        .put("error", AdminPanelManager.formatFirestoreErrorForUi(ex, "Deletion failed — kept in processing."))
                        .toString()
                }
            )
            if (!isFinishing && !isDestroyed) {
                broadcastJsEvent("if (window.onNativeAdminDeletionResult) window.onNativeAdminDeletionResult(${JSONObject.quote(payload)});")
                bridgeAdminFetchDashboard()
            }
        }
    }
}

internal fun MainActivity.bridgeAdminRejectDeletionRequest(hostWebView: WebView, targetUid: String?) {
    val cleanUid = targetUid.orEmpty().trim()
    bridgeRunVerifiedAdminAction(
        hostWebView = hostWebView,
        confirmTitle = "Reject Deletion Request",
        confirmMessage = "Mark deletion request for $cleanUid as rejected?",
        positiveLabel = "Reject"
    ) {
        lifecycleScope.launch {
            val res = AdminPanelManager.rejectDeletionRequest(this@bridgeAdminRejectDeletionRequest, cleanUid)
            val payload = res.fold(
                onSuccess = { JSONObject().put("ok", true).put("uid", cleanUid).put("rejected", true).toString() },
                onFailure = { ex ->
                    JSONObject().put("ok", false).put("uid", cleanUid)
                        .put("error", AdminPanelManager.formatFirestoreErrorForUi(ex, "Reject failed."))
                        .toString()
                }
            )
            if (!isFinishing && !isDestroyed) {
                broadcastJsEvent("if (window.onNativeAdminDeletionResult) window.onNativeAdminDeletionResult(${JSONObject.quote(payload)});")
                bridgeAdminFetchDashboard()
            }
        }
    }
}
