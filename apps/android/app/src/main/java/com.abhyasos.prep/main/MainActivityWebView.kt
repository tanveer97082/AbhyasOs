package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.ComponentCallbacks2
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.util.Locale
import kotlin.math.roundToInt


internal const val APP_ASSETS_HOST = "appassets.androidplatform.net"
internal const val APP_ASSETS_BASE_URL = "https://$APP_ASSETS_HOST/assets/"

private fun isSafeInlineImageDataUrl(rawUrl: String): Boolean {
    val lower = rawUrl.trim().lowercase(Locale.US)
    return lower.startsWith("data:image/png;base64,") ||
        lower.startsWith("data:image/jpeg;base64,") ||
        lower.startsWith("data:image/jpg;base64,") ||
        lower.startsWith("data:image/webp;base64,")
}

// P0-2: the portal's edge-content fetch (portalFetchEdgeJson) must be able
// to reach the PHP /api/content endpoints, but nothing else remote may
// load inside the WebView. Narrow allowlist: https subresource (non
// main-frame) requests to abhyasos.dpdns.org /api/content/* only.
// Returning null lets the request proceed; everything else gets the
// empty 200 stub below. Main-frame navigations stay governed by
// handleSafeWebViewOverride (external Intent), never in-page loads.
// Host literal below must match the single config source (docs/ARCHITECTURE-CONTRACT.md).
private fun isAllowedEdgeContentUrl(rawUrl: String): Boolean {
    val parsed = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return false
    if (!parsed.scheme.equals("https", ignoreCase = true)) return false
    if (!parsed.host.equals("abhyasos.dpdns.org", ignoreCase = true)) return false
    val path = parsed.path ?: return false
    return path == "/api/content" || path.startsWith("/api/content/")
}

private val ALLOWED_PHP_PORTAL_PATHS = setOf(
    "/",
    "/dashboard",
    "/notes",
    "/flashcards",
    "/revision",
    "/cbt",
    "/analytics",
    "/feeds",
    "/community",
    "/team",
    "/leaderboard",
    "/syllabus",
    "/print",
    "/settings",
    "/admin"
)

private fun isAllowedPortalSubresourceUrl(rawUrl: String): Boolean {
    val decoded = runCatching { Uri.decode(rawUrl) }.getOrDefault(rawUrl)
    if (rawUrl.contains("..") || rawUrl.contains("\\") || rawUrl.contains("\u0000") ||
        decoded.contains("..") || decoded.contains("\\") || decoded.contains("\u0000")
    ) {
        return false
    }
    val parsed = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return false
    if (!parsed.scheme.equals("https", ignoreCase = true)) return false
    if (!parsed.host.equals("abhyasos.dpdns.org", ignoreCase = true)) return false
    if (parsed.port != -1 || !parsed.userInfo.isNullOrEmpty()) return false
    val path = parsed.path ?: return false
    if (path.contains("..") || path.contains("\\")) return false
    return path.startsWith("/assets/") ||
        path.startsWith("/api/") ||
        path == "/api" ||
        path.startsWith("/uploads/") ||
        path == "/favicon.svg" ||
        path == "/manifest.webmanifest"
}

internal fun MainActivity.isAllowedLocalWebViewUrl(rawUrl: String): Boolean {
    if (rawUrl == "about:blank") return true
    val decoded = runCatching { Uri.decode(rawUrl) }.getOrDefault(rawUrl)
    if (rawUrl.contains("..") || rawUrl.contains("\\") || rawUrl.contains("\u0000") ||
        decoded.contains("..") || decoded.contains("\\") || decoded.contains("\u0000")
    ) {
        return false
    }
    val parsed = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return false
    if (!parsed.scheme.equals("https", ignoreCase = true)) return false
    if (parsed.port != -1 || !parsed.userInfo.isNullOrEmpty()) return false
    val uriPath = parsed.path ?: return false
    if (uriPath.contains("..") || uriPath.contains("\\")) return false
    if (parsed.host.equals(APP_ASSETS_HOST, ignoreCase = true)) {
        return uriPath == "/assets/" || uriPath.startsWith("/assets/")
    }
    // Allow exact first-party portal routes on the backend host (never /uploads/* or arbitrary paths).
    if (parsed.host.equals("abhyasos.dpdns.org", ignoreCase = true)) {
        val normalizedPath = if (uriPath.length > 1) uriPath.trimEnd('/') else uriPath
        return normalizedPath in ALLOWED_PHP_PORTAL_PATHS
    }
    return false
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
        com.google.android.material.dialog.MaterialAlertDialogBuilder(this)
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


@SuppressLint("SetJavaScriptEnabled")
private fun MainActivity.setupCommonWebView(
    webView: WebView,
    allowZoom: Boolean,
    isNotesReader: Boolean
) {
    val initialSurfaceBg = resolveNativeThemePalette().surfaceBg
    val portalZoom = (AppPreferences.getUiScale(this) * 100f).toInt().coerceIn(85, 130)
    webView.setBackgroundColor(if (isNotesReader) Color.WHITE else initialSurfaceBg)
    val ws = runCatching { webView.settings }.getOrNull() ?: run {
        showActionError("Web content is unavailable on this device.")
        return
    }
    ws.javaScriptEnabled = true
    ws.domStorageEnabled = true
    ws.allowFileAccess = false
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
    ws.textZoom = if (isNotesReader) 100 else portalZoom
    ws.cacheMode = WebSettings.LOAD_NO_CACHE
    ws.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW

    runCatching {
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(ws, false)
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK)) {
            @Suppress("DEPRECATION")
            WebSettingsCompat.setForceDark(ws, WebSettingsCompat.FORCE_DARK_OFF)
        }
    }
}


private fun MainActivity.shouldInterceptSafeWebViewRequest(
    view: WebView?,
    request: WebResourceRequest?
): WebResourceResponse? {
    val uri = request?.url ?: return null
    val rawUrl = uri.toString().trim()
    if (rawUrl.isEmpty() || rawUrl == "about:blank") {
        return null
    }
    if (isAllowedLocalWebViewUrl(rawUrl)) {
        return if (uri.host.equals(APP_ASSETS_HOST, ignoreCase = true)) {
            webViewAssetLoader.shouldInterceptRequest(uri)
                ?: WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
        } else {
            null
        }
    }
    if (uri.host.equals(APP_ASSETS_HOST, ignoreCase = true)) {
        return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
    }
    if (isSafeInlineImageDataUrl(rawUrl)) {
        return null
    }
    if (request.isForMainFrame != true && isAllowedEdgeContentUrl(rawUrl)) {
        return null
    }
    if (request.isForMainFrame != true &&
        view != null &&
        view === dashboardWebView &&
        isAllowedPortalSubresourceUrl(rawUrl)
    ) {
        return null
    }
    return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
}


private fun MainActivity.handleSafeWebViewOverride(request: WebResourceRequest?): Boolean {
    val rawUrl = request?.url?.toString()?.trim().orEmpty()
    if (rawUrl.isEmpty()) return true
    if (isAllowedLocalWebViewUrl(rawUrl)) return false
    val parsed = runCatching { Uri.parse(rawUrl) }.getOrNull()
    if (parsed?.host.equals(APP_ASSETS_HOST, ignoreCase = true)) {
        // Never forward malformed internal appassets URLs to external apps.
        return true
    }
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
    // Block javascript:, data:, content:, http:, and untrusted file:// navigations inside WebView
    return true
}


internal fun MainActivity.ensureDashboardWebView(): WebView? {
    dashboardWebView?.let { return it }
    if (isFinishing || isDestroyed) return null
    val wv = WebView(this).apply {
        id = R.id.dashboardWebView
        layoutParams = FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
    }
    setupCommonWebView(wv, allowZoom = false, isNotesReader = false)
    wv.addJavascriptInterface(WebAppBridge(wv), "AndroidBridge")
    wv.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
            handleSafeWebViewOverride(request)

        override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
            shouldInterceptSafeWebViewRequest(view, request)

        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
            super.onPageStarted(view, url, favicon)
            recordTrustedWebViewUrl(view, url)
        }

        override fun onRenderProcessGone(view: WebView?, detail: android.webkit.RenderProcessGoneDetail?): Boolean =
            handleWebViewRendererGone(view, "Dashboard")

        override fun doUpdateVisitedHistory(view: WebView?, url: String?, isReload: Boolean) {
            super.doUpdateVisitedHistory(view, url, isReload)
            if (!isFinishing && !isDestroyed) updateBackCallbackState()
        }

        override fun onPageFinished(view: WebView?, url: String?) {
            super.onPageFinished(view, url)
            if (isFinishing || isDestroyed) return
            recordTrustedWebViewUrl(view, url)
            dashboardWebViewReady = true
            updateBackCallbackState()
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
    binding.dashboardWebViewContainer.removeAllViews()
    binding.dashboardWebViewContainer.addView(wv)
    dashboardWebView = wv
    return wv
}


internal fun MainActivity.ensureNotesWebView(): WebView? {
    notesWebView?.let { return it }
    if (isFinishing || isDestroyed) return null
    val wv = WebView(this).apply {
        id = R.id.notesWebView
        layoutParams = FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
    }
    setupCommonWebView(wv, allowZoom = true, isNotesReader = true)
    wv.addJavascriptInterface(NotesReaderBridge(wv), "AndroidBridge")
    wv.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
            handleSafeWebViewOverride(request)

        override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
            shouldInterceptSafeWebViewRequest(view, request)

        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
            super.onPageStarted(view, url, favicon)
            recordTrustedWebViewUrl(view, url)
        }

        override fun onRenderProcessGone(view: WebView?, detail: android.webkit.RenderProcessGoneDetail?): Boolean =
            handleWebViewRendererGone(view, "Notes")

        override fun doUpdateVisitedHistory(view: WebView?, url: String?, isReload: Boolean) {
            super.doUpdateVisitedHistory(view, url, isReload)
            if (!isFinishing && !isDestroyed) updateBackCallbackState()
        }

        override fun onPageFinished(view: WebView?, url: String?) {
            super.onPageFinished(view, url)
            if (isFinishing || isDestroyed) return
            recordTrustedWebViewUrl(view, url)
            if (url != expectedNotesUrl) return
            notesDocumentReady = true
            notesRenderedOnce = true
            updateBackCallbackState()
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
    binding.notesReaderStage.notesWebViewContainer.removeAllViews()
    binding.notesReaderStage.notesWebViewContainer.addView(wv)
    notesWebView = wv
    return wv
}


internal fun MainActivity.ensureRevisionWebView(): WebView? {
    revisionWebView?.let { return it }
    if (isFinishing || isDestroyed) return null
    val wv = WebView(this).apply {
        id = R.id.revisionWebView
        layoutParams = FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
    }
    setupCommonWebView(wv, allowZoom = false, isNotesReader = false)
    wv.addJavascriptInterface(WebAppBridge(wv), "AndroidBridge")
    wv.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
            handleSafeWebViewOverride(request)

        override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
            shouldInterceptSafeWebViewRequest(view, request)

        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
            super.onPageStarted(view, url, favicon)
            recordTrustedWebViewUrl(view, url)
        }

        override fun onRenderProcessGone(view: WebView?, detail: android.webkit.RenderProcessGoneDetail?): Boolean =
            handleWebViewRendererGone(view, "Revision")

        override fun doUpdateVisitedHistory(view: WebView?, url: String?, isReload: Boolean) {
            super.doUpdateVisitedHistory(view, url, isReload)
            if (!isFinishing && !isDestroyed) updateBackCallbackState()
        }

        override fun onPageFinished(view: WebView?, url: String?) {
            super.onPageFinished(view, url)
            if (isFinishing || isDestroyed) return
            recordTrustedWebViewUrl(view, url)
            revisionWebViewReady = true
            updateBackCallbackState()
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
    binding.revisionWebViewContainer.removeAllViews()
    binding.revisionWebViewContainer.addView(wv)
    revisionWebView = wv
    return wv
}


internal fun MainActivity.ensureTestsWebView(): WebView? {
    testsWebView?.let { return it }
    if (isFinishing || isDestroyed) return null
    val wv = WebView(this).apply {
        id = R.id.testsWebView
        layoutParams = FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
    }
    setupCommonWebView(wv, allowZoom = false, isNotesReader = false)
    wv.addJavascriptInterface(WebAppBridge(wv), "AndroidBridge")
    wv.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
            handleSafeWebViewOverride(request)

        override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
            shouldInterceptSafeWebViewRequest(view, request)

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
            view?.visibility = View.VISIBLE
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
    binding.testsWebViewContainer.removeAllViews()
    binding.testsWebViewContainer.addView(wv)
    testsWebView = wv
    return wv
}


internal fun MainActivity.configureWebViews() {
    // Only boot the initial/default tab WebView at startup;
    // Notes, Quick Revision, and Tests WebViews are created lazily on first visit.
    ensureDashboardWebView()
}


internal fun MainActivity.releaseWebView(wv: WebView?) {
    if (wv == null) return
    trustedWebViewUrls.remove(System.identityHashCode(wv))
    runCatching {
        (wv.parent as? ViewGroup)?.removeView(wv)
        wv.stopLoading()
        wv.loadUrl("about:blank")
        wv.clearHistory()
        wv.removeJavascriptInterface("AndroidBridge")
        wv.destroy()
    }.onFailure { Log.w("MainActivity", "Could not destroy WebView cleanly", it) }
}


internal fun MainActivity.releaseInactiveTabWebViews(keepActiveTab: Boolean = true) {
    if (!keepActiveTab || (activeTabId != R.id.nav_dashboard && activeTabId != R.id.nav_community)) {
        dashboardWebView?.let { wv ->
            releaseWebView(wv)
            dashboardWebView = null
            dashboardWebViewReady = false
            dashboardPortalLoaded = false
        }
    }
    if (!keepActiveTab || activeTabId != R.id.nav_notes) {
        notesWebView?.let { wv ->
            releaseWebView(wv)
            notesWebView = null
            notesDocumentReady = false
            notesRenderedOnce = false
        }
    }
    if (!keepActiveTab || activeTabId != R.id.nav_revision) {
        revisionPortalLoadJob?.cancel()
        revisionWebView?.let { wv ->
            releaseWebView(wv)
            revisionWebView = null
            revisionWebViewReady = false
            revisionPortalLoaded = false
        }
    }
    if ((!keepActiveTab || activeTabId != R.id.nav_tests) && !isExamModeActive) {
        testsPortalLoadJob?.cancel()
        testsWebView?.let { wv ->
            releaseWebView(wv)
            testsWebView = null
            testsWebViewReady = false
            testsPortalLoaded = false
        }
    }
}


@Suppress("DEPRECATION")
internal fun MainActivity.handleActivityMemoryTrim(level: Int) {
    val underPressure = level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW ||
        level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL ||
        level == ComponentCallbacks2.TRIM_MEMORY_MODERATE ||
        level == ComponentCallbacks2.TRIM_MEMORY_COMPLETE ||
        level == ComponentCallbacks2.TRIM_MEMORY_BACKGROUND ||
        level == ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN
    if (!underPressure) return

    releaseInactiveTabWebViews(keepActiveTab = true)
    if (isRepositoryInitialized()) {
        repository.clearCache()
    }
    if (activeTabId != R.id.nav_notes || notesLevel != NotesLevel.UNITS) {
        notesUnitBodyCache.clear()
        notesUnitBodyCacheSubjectId = null
    }
    OfflineAiTutorEngine.releaseEngineCacheIfIdle()
    UrduOcrHelper.clearCacheIfIdle(this)
    MlKitOcrHelper.clearCacheIfIdle()

    if (level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL ||
        level == ComponentCallbacks2.TRIM_MEMORY_COMPLETE ||
        level == ComponentCallbacks2.TRIM_MEMORY_BACKGROUND
    ) {
        if (!isExamModeActive) {
            OfflineTtsManager.stop()
            broadcastJsEvent("if (window.onNativeTtsState) window.onNativeTtsState(false);")
        }
        if (level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL ||
            level == ComponentCallbacks2.TRIM_MEMORY_COMPLETE
        ) {
            releaseTempPrintWebView()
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
    return "${APP_ASSETS_BASE_URL}exam_portal.html?mode=$safeMode&$cacheBust"
}


internal fun MainActivity.loadDashboardPortal() {
    if (dashboardPortalLoaded || isFinishing || isDestroyed) return
    val wv = ensureDashboardWebView() ?: return
    try {
        dashboardPortalLoaded = true
        val url = examPortalAssetUrl("dashboard")
        recordTrustedWebViewUrl(wv, url)
        wv.loadUrl(url)
    } catch (ex: Exception) {
        dashboardPortalLoaded = false
        Log.e("MainActivity", "Unable to load the dashboard portal", ex)
        showActionError("Dashboard could not be loaded.")
    }
}


internal fun MainActivity.loadRevisionPortal() {
    if (revisionPortalLoaded || revisionPortalLoadJob?.isActive == true || isFinishing || isDestroyed) return
    val wv = ensureRevisionWebView() ?: return
    binding.revisionLoadingIndicator.visibility = View.VISIBLE
    revisionPortalLoadJob = lifecycleScope.launch {
        try {
            withContext(Dispatchers.IO) {
                repository.getSubjectsIndexRawJson()
            }
            if (isFinishing || isDestroyed) return@launch
            revisionPortalLoaded = true
            val url = examPortalAssetUrl("revision")
            recordTrustedWebViewUrl(wv, url)
            wv.loadUrl(url)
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
    if (testsPortalLoaded || testsPortalLoadJob?.isActive == true || isFinishing || isDestroyed) return
    val wv = ensureTestsWebView() ?: return
    binding.testsLoadingIndicator.visibility = View.VISIBLE
    testsPortalLoadJob = lifecycleScope.launch {
        try {
            withContext(Dispatchers.IO) {
                repository.getSubjectsIndexRawJson()
            }
            if (isFinishing || isDestroyed) return@launch
            testsPortalLoaded = true
            val url = examPortalAssetUrl("tests")
            recordTrustedWebViewUrl(wv, url)
            wv.loadUrl(url)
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
        "Dashboard" -> {
            dashboardWebViewReady = false
            dashboardPortalLoaded = false
            if (dashboardWebView === view) dashboardWebView = null
        }
        "Revision" -> {
            revisionWebViewReady = false
            revisionPortalLoaded = false
            binding.revisionLoadingIndicator.visibility = View.GONE
            if (revisionWebView === view) revisionWebView = null
        }
        "Notes" -> {
            notesDocumentReady = false
            notesRenderedOnce = false
            binding.notesReaderStage.notesLoadingIndicator.visibility = View.GONE
            if (notesWebView === view) notesWebView = null
        }
        else -> {
            testsWebViewReady = false
            testsPortalLoaded = false
            binding.testsLoadingIndicator.visibility = View.GONE
            if (testsWebView === view) testsWebView = null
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
        safeView.loadDataWithBaseURL(APP_ASSETS_BASE_URL, html, "text/html", "UTF-8", null)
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
    val uri = request?.url ?: return null
    val rawUrl = uri.toString().trim()
    if (rawUrl.isEmpty() || rawUrl == "about:blank") return null
    if (isAllowedLocalWebViewUrl(rawUrl)) {
        return if (uri.host.equals(APP_ASSETS_HOST, ignoreCase = true)) {
            webViewAssetLoader.shouldInterceptRequest(uri)
                ?: WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
        } else {
            null
        }
    }
    if (isSafeInlineImageDataUrl(rawUrl)) {
        return null
    }
    return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
}


internal fun MainActivity.broadcastJsEvent(script: String) {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        if (dashboardWebViewReady) dashboardWebView?.evaluateJavascript(script, null)
        if (revisionWebViewReady) revisionWebView?.evaluateJavascript(script, null)
        if (testsWebViewReady) testsWebView?.evaluateJavascript(script, null)
        if (notesDocumentReady) notesWebView?.evaluateJavascript(script, null)
    }
}


internal fun MainActivity.resolveBridgePromise(
    targetWebView: WebView,
    callbackId: String?,
    payload: String
) {
    val safeCb = callbackId.orEmpty().trim().take(80)
    if (safeCb.isBlank()) return
    val quotedCb = JSONObject.quote(safeCb)
    val quotedPayload = JSONObject.quote(payload)
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        if (isTrustedBridgeWebViewSync(targetWebView)) {
            targetWebView.evaluateJavascript(
                "if (typeof window.__resolveBridgePromise === 'function') window.__resolveBridgePromise($quotedCb, $quotedPayload);",
                null
            )
        }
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
