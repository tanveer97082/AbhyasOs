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


internal fun MainActivity.isAllowedLocalWebViewUrl(rawUrl: String): Boolean {
    if (rawUrl == "about:blank") return true
    val decoded = runCatching { Uri.decode(rawUrl) }.getOrDefault(rawUrl)
    if (rawUrl.contains("..") || rawUrl.contains("\\") || rawUrl.contains("\u0000") ||
        decoded.contains("..") || decoded.contains("\\") || decoded.contains("\u0000")
    ) {
        return false
    }
    val parsed = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return false
    if (!parsed.scheme.equals("file", ignoreCase = true)) return false
    val uriPath = parsed.path ?: return false
    if (uriPath == "/android_asset/" || uriPath.startsWith("/android_asset/")) {
        return true
    }
    return runCatching {
        val otaDir = File(filesDir, "ota_bundle").canonicalFile
        val target = File(uriPath).canonicalFile
        target.path.startsWith(otaDir.path + File.separator)
    }.getOrDefault(false)
}


internal fun MainActivity.recordTrustedWebViewUrl(webView: WebView?, rawUrl: String?) {
    if (webView == null) return
    val key = System.identityHashCode(webView)
    val url = rawUrl?.trim().orEmpty()
    if (url.isNotEmpty() && url != "about:blank" && isAllowedLocalWebViewUrl(url)) {
        trustedWebViewUrls[key] = url
    } else {
        trustedWebViewUrls.remove(key)
    }
}


internal fun MainActivity.isTrustedBridgeWebViewSync(
    webView: WebView,
    requiredTabId: Int? = null
): Boolean {
    if (isFinishing || isDestroyed) return false
    if (requiredTabId != null && activeTabId != requiredTabId) return false
    val key = System.identityHashCode(webView)
    val trackedUrl = trustedWebViewUrls[key]?.trim().orEmpty()
    val candidateUrl = if (android.os.Looper.myLooper() == android.os.Looper.getMainLooper()) {
        val liveUrl = webView.url?.trim().orEmpty()
        if (liveUrl.isNotEmpty() && liveUrl != "about:blank" && !isAllowedLocalWebViewUrl(liveUrl)) {
            trustedWebViewUrls.remove(key)
            return false
        }
        liveUrl.ifBlank { trackedUrl }
    } else {
        trackedUrl
    }
    if (candidateUrl.isEmpty() || candidateUrl == "about:blank") return false
    return isAllowedLocalWebViewUrl(candidateUrl)
}


internal fun MainActivity.isTrustedBridgeWebView(
    webView: WebView,
    requiredTabId: Int? = null
): Boolean = isTrustedBridgeWebViewSync(webView, requiredTabId = requiredTabId)


internal fun MainActivity.confirmSensitiveBridgeAction(
    webView: WebView,
    requiredTabId: Int?,
    title: String,
    message: String,
    positiveLabel: String,
    onCancelled: (() -> Unit)? = null,
    onConfirmed: () -> Unit
) {
    if (!isTrustedBridgeWebViewSync(webView, requiredTabId = requiredTabId)) {
        onCancelled?.invoke()
        return
    }
    runOnUiThread {
        if (!isTrustedBridgeWebViewSync(webView, requiredTabId = requiredTabId)) {
            onCancelled?.invoke()
            return@runOnUiThread
        }
        var handled = false
        MaterialAlertDialogBuilder(this)
            .setTitle(title)
            .setMessage(message)
            .setPositiveButton(positiveLabel) { _, _ ->
                handled = true
                if (!isFinishing && !isDestroyed && isTrustedBridgeWebViewSync(webView, requiredTabId = requiredTabId)) {
                    onConfirmed()
                } else {
                    onCancelled?.invoke()
                }
            }
            .setNegativeButton(android.R.string.cancel) { _, _ ->
                if (!handled) {
                    handled = true
                    onCancelled?.invoke()
                }
            }
            .setOnCancelListener {
                if (!handled) {
                    handled = true
                    onCancelled?.invoke()
                }
            }
            .show()
    }
}


internal fun MainActivity.configureWebViews() {
    val initialSurfaceBg = resolveNativeThemePalette().surfaceBg

    // The bridge is registered by the caller with its concrete type so that lint
    // can verify the @JavascriptInterface annotations on the exposed methods.
    @SuppressLint("SetJavaScriptEnabled")
    fun setupCommon(webView: WebView, allowZoom: Boolean, forceLightOnly: Boolean) {
        webView.setBackgroundColor(if (forceLightOnly) Color.WHITE else initialSurfaceBg)
        val ws = runCatching { webView.settings }.getOrNull() ?: run {
            showActionError("Web content is unavailable on this device.")
            return
        }
        ws.javaScriptEnabled = true
        ws.domStorageEnabled = true
        ws.allowFileAccess = true
        ws.allowContentAccess = false
        @Suppress("DEPRECATION")
        ws.allowFileAccessFromFileURLs = false
        @Suppress("DEPRECATION")
        ws.allowUniversalAccessFromFileURLs = false
        ws.setGeolocationEnabled(false)
        @Suppress("DEPRECATION")
        ws.savePassword = false
        @Suppress("DEPRECATION")
        ws.saveFormData = false
        ws.builtInZoomControls = allowZoom
        ws.displayZoomControls = false
        ws.useWideViewPort = allowZoom
        ws.loadWithOverviewMode = allowZoom
        ws.textZoom = 100
        ws.cacheMode = WebSettings.LOAD_NO_CACHE
        ws.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW

        if (forceLightOnly) {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
                WebSettingsCompat.setAlgorithmicDarkeningAllowed(ws, false)
            }
            if (WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK)) {
                @Suppress("DEPRECATION")
                WebSettingsCompat.setForceDark(ws, WebSettingsCompat.FORCE_DARK_OFF)
            }
        }
    }

    fun isSafeInlineImageDataUrl(rawUrl: String): Boolean {
        val lower = rawUrl.trim().lowercase(Locale.US)
        return lower.startsWith("data:image/png;base64,") ||
            lower.startsWith("data:image/jpeg;base64,") ||
            lower.startsWith("data:image/jpg;base64,") ||
            lower.startsWith("data:image/webp;base64,")
    }

    // P0-2: the portal's edge-content fetch (portalFetchEdgeJson) must be able
    // to reach the Worker/R2 content endpoints, but nothing else remote may
    // load inside the WebView. Narrow allowlist: https subresource (non
    // main-frame) requests to abhyasos.dpdns.org /api/content/* or /r2/* only.
    // Returning null lets the request proceed; everything else gets the
    // empty 200 stub below. Main-frame navigations stay governed by
    // handleSafeWebViewOverride (external Intent), never in-page loads.
    // Host literal below must match the single config source (docs/ARCHITECTURE-CONTRACT.md).
    fun isAllowedEdgeContentUrl(rawUrl: String): Boolean {
        val parsed = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return false
        if (!parsed.scheme.equals("https", ignoreCase = true)) return false
        if (!parsed.host.equals("abhyasos.dpdns.org", ignoreCase = true)) return false
        val path = parsed.path ?: return false
        return path == "/api/content" || path.startsWith("/api/content/") || path.startsWith("/r2/")
    }

    fun shouldInterceptSafeWebViewRequest(request: WebResourceRequest?): WebResourceResponse? {
        val rawUrl = request?.url?.toString()?.trim().orEmpty()
        if (rawUrl.isEmpty() || isAllowedLocalWebViewUrl(rawUrl) || isSafeInlineImageDataUrl(rawUrl)) {
            return null
        }
        if (request?.isForMainFrame != true && isAllowedEdgeContentUrl(rawUrl)) {
            return null
        }
        return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
    }

    fun handleSafeWebViewOverride(request: WebResourceRequest?): Boolean {
        val rawUrl = request?.url?.toString()?.trim().orEmpty()
        if (rawUrl.isEmpty()) return true
        if (isAllowedLocalWebViewUrl(rawUrl)) return false
        val lowerUrl = rawUrl.lowercase(Locale.US)
        val isAllowedExternal = lowerUrl.startsWith("https://") ||
            lowerUrl.startsWith("mailto:") ||
            lowerUrl.startsWith("sms:") ||
            lowerUrl.startsWith("whatsapp://")
        if (isAllowedExternal) {
            runOnUiThread {
                if (!isFinishing && !isDestroyed) {
                    runCatching {
                        val uri = Uri.parse(rawUrl)
                        val intent = when {
                            lowerUrl.startsWith("mailto:") || lowerUrl.startsWith("sms:") ->
                                Intent.createChooser(Intent(Intent.ACTION_SENDTO, uri), null)
                            else -> Intent(Intent.ACTION_VIEW, uri)
                        }
                        startActivity(intent)
                    }
                }
            }
        }
        // Block javascript:, data:, content:, http:, and unauthorized file:// navigations inside WebView
        return true
    }

    // Register each bridge with its concrete type (lint verifies the
    // @JavascriptInterface annotations on the exposed methods).
    setupCommon(binding.dashboardWebView, allowZoom = false, forceLightOnly = true)
    run {
        val bridge = WebAppBridge(binding.dashboardWebView)
        binding.dashboardWebView.addJavascriptInterface(bridge, "AndroidBridge")
        binding.dashboardWebView.addJavascriptInterface(bridge, "NativeBridge")
    }
    setupCommon(binding.notesReaderStage.notesWebView, allowZoom = true, forceLightOnly = true)
    run {
        val bridge = NotesReaderBridge(binding.notesReaderStage.notesWebView)
        binding.notesReaderStage.notesWebView.addJavascriptInterface(bridge, "AndroidBridge")
        binding.notesReaderStage.notesWebView.addJavascriptInterface(bridge, "NativeBridge")
    }
    setupCommon(binding.revisionWebView, allowZoom = false, forceLightOnly = true)
    run {
        val bridge = WebAppBridge(binding.revisionWebView)
        binding.revisionWebView.addJavascriptInterface(bridge, "AndroidBridge")
        binding.revisionWebView.addJavascriptInterface(bridge, "NativeBridge")
    }
    setupCommon(binding.testsWebView, allowZoom = false, forceLightOnly = true)
    run {
        val bridge = WebAppBridge(binding.testsWebView)
        binding.testsWebView.addJavascriptInterface(bridge, "AndroidBridge")
        binding.testsWebView.addJavascriptInterface(bridge, "NativeBridge")
    }

    binding.dashboardWebView.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
            handleSafeWebViewOverride(request)

        override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
            shouldInterceptSafeWebViewRequest(request)

        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
            super.onPageStarted(view, url, favicon)
            recordTrustedWebViewUrl(view, url)
        }

        override fun onRenderProcessGone(view: WebView?, detail: android.webkit.RenderProcessGoneDetail?): Boolean =
            handleWebViewRendererGone(view, "Dashboard")

        override fun onPageFinished(view: WebView?, url: String?) {
            super.onPageFinished(view, url)
            if (isFinishing || isDestroyed) return
            recordTrustedWebViewUrl(view, url)
            dashboardWebViewReady = true
            pushNativeStateToWebView(view)
            val pendingAuthPayload = pendingEmailLinkAuthPayload
            val pendingLinkUrl = pendingEmailLinkUrl
            if (pendingAuthPayload != null || pendingLinkUrl != null) {
                pendingEmailLinkAuthPayload = null
                pendingEmailLinkUrl = null
                val script = buildString {
                    if (pendingAuthPayload != null) {
                        append("if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(")
                        append(JSONObject.quote(pendingAuthPayload))
                        append("); ")
                    }
                    if (pendingLinkUrl != null) {
                        append("if (typeof window.completeEmailLinkSignIn === 'function') window.completeEmailLinkSignIn(")
                        append(JSONObject.quote(pendingLinkUrl))
                        append(");")
                    }
                }
                if (script.isNotBlank()) {
                    view?.evaluateJavascript(script, null)
                }
            }
        }

        override fun onReceivedError(
            view: WebView?,
            request: WebResourceRequest?,
            error: android.webkit.WebResourceError?
        ) {
            super.onReceivedError(view, request, error)
            if (request?.isForMainFrame == true) showWebViewError(view, "Dashboard")
        }
    }

    binding.notesReaderStage.notesWebView.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
            handleSafeWebViewOverride(request)

        override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
            shouldInterceptSafeWebViewRequest(request)

        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
            super.onPageStarted(view, url, favicon)
            recordTrustedWebViewUrl(view, url)
        }

        override fun onRenderProcessGone(view: WebView?, detail: android.webkit.RenderProcessGoneDetail?): Boolean =
            handleWebViewRendererGone(view, "Notes")

        override fun onPageFinished(view: WebView?, url: String?) {
            super.onPageFinished(view, url)
            if (isFinishing || isDestroyed) return
            recordTrustedWebViewUrl(view, url)
            if (url != expectedNotesUrl) return
            notesDocumentReady = true
            notesRenderedOnce = true
            binding.notesReaderStage.notesLoadingIndicator.visibility = View.GONE
            pendingNotesAction?.also { action ->
                pendingNotesAction = null
                runUiSafely("Continue PDF action") { action() }
            }
        }

        override fun onReceivedError(
            view: WebView?,
            request: WebResourceRequest?,
            error: android.webkit.WebResourceError?
        ) {
            super.onReceivedError(view, request, error)
            if (request?.isForMainFrame == true) {
                binding.notesReaderStage.notesLoadingIndicator.visibility = View.GONE
                notesDocumentReady = false
                showWebViewError(view, "Notes")
            }
        }
    }

    binding.revisionWebView.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
            handleSafeWebViewOverride(request)

        override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
            shouldInterceptSafeWebViewRequest(request)

        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
            super.onPageStarted(view, url, favicon)
            recordTrustedWebViewUrl(view, url)
        }

        override fun onRenderProcessGone(view: WebView?, detail: android.webkit.RenderProcessGoneDetail?): Boolean =
            handleWebViewRendererGone(view, "Revision")

        override fun onPageFinished(view: WebView?, url: String?) {
            super.onPageFinished(view, url)
            if (isFinishing || isDestroyed) return
            recordTrustedWebViewUrl(view, url)
            revisionWebViewReady = true
            binding.revisionLoadingIndicator.visibility = View.GONE
            pushNativeStateToWebView(view)
            val pending = pendingRevisionContext
            if (pending != null) {
                pendingRevisionContext = null
                dispatchRevisionContextJs(pending.first, pending.second)
            }
            if (pendingOpenFormulaSheet) {
                pendingOpenFormulaSheet = false
                view?.evaluateJavascript(
                    "if (typeof window.openFormulaPocketSheet === 'function') window.openFormulaPocketSheet();",
                    null
                )
            }
        }

        override fun onReceivedError(
            view: WebView?,
            request: WebResourceRequest?,
            error: android.webkit.WebResourceError?
        ) {
            super.onReceivedError(view, request, error)
            if (request?.isForMainFrame == true) {
                revisionWebViewReady = false
                binding.revisionLoadingIndicator.visibility = View.GONE
                showWebViewError(view, "Quick Revision")
            }
        }
    }

    binding.testsWebView.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
            handleSafeWebViewOverride(request)

        override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
            shouldInterceptSafeWebViewRequest(request)

        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
            super.onPageStarted(view, url, favicon)
            recordTrustedWebViewUrl(view, url)
        }

        override fun onRenderProcessGone(view: WebView?, detail: android.webkit.RenderProcessGoneDetail?): Boolean =
            handleWebViewRendererGone(view, "Practice sets")

        override fun onPageFinished(view: WebView?, url: String?) {
            super.onPageFinished(view, url)
            if (isFinishing || isDestroyed) return
            recordTrustedWebViewUrl(view, url)
            testsWebViewReady = true
            binding.testsLoadingIndicator.visibility = View.GONE
            pushNativeStateToWebView(view)
            val pending = pendingTestLaunchPayload
            if (pending != null) {
                pendingTestLaunchPayload = null
                dispatchTestLaunchJs(pending)
            }
            binding.testsWebView.visibility = View.VISIBLE
            if (pendingOpenTestHistoryHub) {
                pendingOpenTestHistoryHub = false
                view?.evaluateJavascript(
                    "if (typeof window.openTestHistoryHub === 'function') window.openTestHistoryHub();",
                    null
                )
            }
        }

        override fun onReceivedError(
            view: WebView?,
            request: WebResourceRequest?,
            error: android.webkit.WebResourceError?
        ) {
            super.onReceivedError(view, request, error)
            if (request?.isForMainFrame == true) {
                testsWebViewReady = false
                binding.testsLoadingIndicator.visibility = View.GONE
                showWebViewError(view, "Practice sets")
            }
        }
    }
}


internal fun MainActivity.examPortalAssetUrl(mode: String): String {
    val safeMode = when (mode) {
        "tests" -> "tests"
        "revision" -> "revision"
        "notices" -> "notices"
        else -> "dashboard"
    }
    val installedOtaVersion = AppPreferences.getOtaBundleVersion(this)
        .replace(Regex("[^A-Za-z0-9._-]"), "_")
        .ifBlank { "bundled" }
    val cacheBust = "v=${BuildConfig.VERSION_CODE}.$installedOtaVersion"
    return "file:///android_asset/exam_portal.html?mode=$safeMode&$cacheBust"
}


internal fun MainActivity.loadDashboardPortal() {
    if (dashboardPortalLoaded || isFinishing || isDestroyed) return
    try {
        dashboardPortalLoaded = true
        val url = examPortalAssetUrl("dashboard")
        recordTrustedWebViewUrl(binding.dashboardWebView, url)
        binding.dashboardWebView.loadUrl(url)
    } catch (ex: Exception) {
        dashboardPortalLoaded = false
        Log.e("MainActivity", "Unable to load the dashboard portal", ex)
        showActionError("Dashboard could not be loaded.")
    }
}


internal fun MainActivity.loadRevisionPortal() {
    val hostActivity = this
    if (revisionPortalLoaded || revisionPortalLoadJob?.isActive == true || isFinishing || isDestroyed) return
    binding.revisionLoadingIndicator.visibility = View.VISIBLE
    revisionPortalLoadJob = lifecycleScope.launch {
        try {
            withContext(Dispatchers.IO) {
                repository.getSubjectsIndexRawJson()
            }
            if (isFinishing || isDestroyed) return@launch
            revisionPortalLoaded = true
            val url = examPortalAssetUrl("revision")
            recordTrustedWebViewUrl(binding.revisionWebView, url)
            binding.revisionWebView.loadUrl(url)
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            revisionPortalLoaded = false
            binding.revisionLoadingIndicator.visibility = View.GONE
            Log.e("MainActivity", "Unable to load Quick Revision portal", ex)
            showActionError("Quick Revision could not be loaded.")
        }
    }
}


internal fun MainActivity.loadTestsPortal() {
    val hostActivity = this
    if (testsPortalLoaded || testsPortalLoadJob?.isActive == true || isFinishing || isDestroyed) return
    binding.testsLoadingIndicator.visibility = View.VISIBLE
    testsPortalLoadJob = lifecycleScope.launch {
        try {
            withContext(Dispatchers.IO) {
                repository.getSubjectsIndexRawJson()
            }
            if (isFinishing || isDestroyed) return@launch
            testsPortalLoaded = true
            val url = examPortalAssetUrl("tests")
            recordTrustedWebViewUrl(binding.testsWebView, url)
            binding.testsWebView.loadUrl(url)
        } catch (ex: kotlinx.coroutines.CancellationException) {
            throw ex
        } catch (ex: Exception) {
            testsPortalLoaded = false
            binding.testsLoadingIndicator.visibility = View.GONE
            Log.e("MainActivity", "Unable to prepare practice data", ex)
            showActionError("Practice sets could not be loaded.")
        }
    }
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.handleWebViewRendererGone(view: WebView?, section: String): Boolean {
    Log.e("MainActivity", "$section WebView renderer exited")
    if (view != null) trustedWebViewUrls.remove(System.identityHashCode(view))
    when (section) {
        "Dashboard" -> dashboardWebViewReady = false
        "Revision" -> {
            revisionWebViewReady = false
            revisionPortalLoaded = false
            binding.revisionLoadingIndicator.visibility = View.GONE
        }
        "Notes" -> {
            notesDocumentReady = false
            notesRenderedOnce = false
            binding.notesReaderStage.notesLoadingIndicator.visibility = View.GONE
        }
        else -> {
            testsWebViewReady = false
            testsPortalLoaded = false
            binding.testsLoadingIndicator.visibility = View.GONE
        }
    }
    if (view == null) return true

    val parent = view.parent as? ViewGroup
    parent?.removeView(view)
    runCatching { view.destroy() }
        .onFailure { Log.w("MainActivity", "Could not destroy failed $section WebView", it) }

    if (!isFinishing && !isDestroyed && rendererRecoveryAttempts == 0) {
        rendererRecoveryAttempts = 1
        recreate()
    } else if (parent != null) {
        val fallback = TextView(this).apply {
            text = "$section content stopped unexpectedly. Reopen this section to try again."
            setPadding(24, 24, 24, 24)
        }
        parent.addView(
            fallback,
            ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        )
        showActionError("$section content stopped. The app is still running.")
    }
    return true
}


internal fun MainActivity.showWebViewError(view: WebView?, section: String) {
    Log.e("MainActivity", "$section page failed to load")
    val safeView = view ?: return
    trustedWebViewUrls.remove(System.identityHashCode(safeView))
    val html = "<!doctype html><meta charset=\"utf-8\"><body style=\"font:16px sans-serif;padding:24px;color:#334155\">$section could not be loaded. Please close and reopen this section.</body>"
    runCatching {
        safeView.loadDataWithBaseURL("file:///android_asset/", html, "text/html", "UTF-8", null)
    }.onFailure { Log.e("MainActivity", "Unable to display WebView fallback", it) }
}


internal fun MainActivity.attachOffscreenPrintWebView(webView: WebView) {
    val density = resources.displayMetrics.density.takeIf { it.isFinite() && it > 0f } ?: 1f
    val a4W = (794f * density).roundToInt().coerceAtLeast(794)
    val a4H = (1123f * density).roundToInt().coerceAtLeast(1123)
    webView.visibility = View.INVISIBLE
    webView.alpha = 0f
    webView.isClickable = false
    webView.isFocusable = false
    val contentHost = findViewById<ViewGroup>(android.R.id.content)
    contentHost?.addView(webView, 0, FrameLayout.LayoutParams(a4W, a4H))
    val wSpec = View.MeasureSpec.makeMeasureSpec(a4W, View.MeasureSpec.EXACTLY)
    val hSpec = View.MeasureSpec.makeMeasureSpec(a4H, View.MeasureSpec.EXACTLY)
    webView.measure(wSpec, hSpec)
    webView.layout(0, 0, a4W, a4H)
}


internal fun MainActivity.releaseTempPrintWebView() {
    tempPrintWebView?.let { existing ->
        runCatching {
            (existing.parent as? ViewGroup)?.removeView(existing)
            existing.stopLoading()
            existing.destroy()
        }
        tempPrintWebView = null
    }
}


internal fun MainActivity.shouldInterceptOfflinePrintAsset(request: WebResourceRequest?): WebResourceResponse? {
    val rawUrl = request?.url?.toString()?.trim().orEmpty()
    if (rawUrl.isEmpty() || rawUrl == "about:blank") return null
    val decoded = runCatching { Uri.decode(rawUrl) }.getOrDefault(rawUrl)
    val hasTraversal = rawUrl.contains("..") || rawUrl.contains("\\") || rawUrl.contains("\u0000") ||
        decoded.contains("..") || decoded.contains("\\") || decoded.contains("\u0000")
    if (!hasTraversal && rawUrl.startsWith("file:///android_asset/")) {
        return null
    }
    val lower = rawUrl.lowercase(Locale.US)
    if (lower.startsWith("data:image/png;base64,") ||
        lower.startsWith("data:image/jpeg;base64,") ||
        lower.startsWith("data:image/jpg;base64,") ||
        lower.startsWith("data:image/webp;base64,")
    ) {
        return null
    }
    return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
}


internal fun MainActivity.broadcastJsEvent(script: String) {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        if (dashboardWebViewReady) binding.dashboardWebView.evaluateJavascript(script, null)
        if (revisionWebViewReady) binding.revisionWebView.evaluateJavascript(script, null)
        if (testsWebViewReady) binding.testsWebView.evaluateJavascript(script, null)
        if (notesDocumentReady) binding.notesReaderStage.notesWebView.evaluateJavascript(script, null)
    }
}


internal fun MainActivity.dispatchNativeBridgeEvent(eventType: String, payloadJson: String) {
    val quotedType = JSONObject.quote(eventType)
    val quotedPayload = JSONObject.quote(payloadJson)
    broadcastJsEvent("if (typeof window.onNativeBridgeEvent === 'function') window.onNativeBridgeEvent($quotedType, $quotedPayload);")
}


internal fun MainActivity.pushAiModelStatusToWebViews() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        val statusJson = OfflineAiTutorEngine.getStatusJson(this)
        val quoted = JSONObject.quote(statusJson)
        broadcastJsEvent("if (window.onOfflineAiModelStatus) window.onOfflineAiModelStatus($quoted);")
        dispatchNativeBridgeEvent("AI_DOWNLOAD_PROGRESS", statusJson)
        inAppTutorBadge?.text = OfflineAiTutorEngine.getStatus(this).statusLabel
    }
}

