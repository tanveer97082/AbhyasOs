package com.bseb.revisionnotes

import android.content.Context
import android.graphics.Color
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

internal fun isSafeBridgeSlug(raw: String?): Boolean {
    if (raw.isNullOrBlank() || raw.length > 64) return false
    if (raw.contains("..") || raw.contains("/") || raw.contains("\\") || raw.contains("\u0000")) return false
    return raw.matches(Regex("^[a-z0-9_-]+$"))
}

internal fun sanitizeBridgePdfName(raw: String?, fallback: String): String {
    val cleaned = raw.orEmpty()
        .replace("\u0000", "")
        .replace(Regex("[/\\\\]+"), "_")
        .replace(Regex("[^A-Za-z0-9._-]"), "_")
        .replace(Regex("\\.{2,}"), "_")
        .trimStart('.')
        .take(92)
    return if (cleaned.isBlank() || cleaned.equals(".pdf", ignoreCase = true)) fallback else cleaned
}

internal fun MainActivity.bridgeGetSubjectsIndexJson(): String = try {
    repository.getSubjectsIndexRawJson()
} catch (ex: Exception) {
    Log.e("WebAppBridge", "Unable to provide subjects index", ex)
    "[]"
}

internal fun MainActivity.bridgeGetSubjectsIndexJsonAsync(targetWebView: WebView, callbackId: String?) {
    lifecycleScope.launch(Dispatchers.IO) {
        val json = bridgeGetSubjectsIndexJson()
        resolveBridgePromise(targetWebView, callbackId, json)
    }
}

internal fun MainActivity.bridgeGetSubjectJson(subjectId: String, chapterIdsJson: String): String {
    if (!isSafeBridgeSlug(subjectId)) return "{}"
    return try {
        val chapterIds = runCatching {
            JSONArray(chapterIdsJson)
        }.getOrNull()?.let { ids ->
            buildSet {
                for (i in 0 until ids.length()) {
                    val id = ids.optInt(i, 0)
                    if (id > 0) add(id)
                }
            }
        }
        repository.getSubjectRawJson(subjectId, chapterIds)
    } catch (ex: Exception) {
        Log.e("WebAppBridge", "Unable to provide subject data for $subjectId", ex)
        "{}"
    }
}

internal fun MainActivity.bridgeGetSubjectJsonAsync(
    targetWebView: WebView,
    subjectId: String,
    chapterIdsJson: String,
    callbackId: String?
) {
    lifecycleScope.launch(Dispatchers.IO) {
        val json = bridgeGetSubjectJson(subjectId, chapterIdsJson)
        resolveBridgePromise(targetWebView, callbackId, json)
    }
}

internal fun MainActivity.bridgeGetModelPapersJson(): String = try {
    repository.getModelPapersRawJson()
} catch (ex: Exception) {
    Log.e("WebAppBridge", "Unable to provide model papers", ex)
    "[]"
}

internal fun MainActivity.bridgeGetModelPapersJsonAsync(targetWebView: WebView, callbackId: String?) {
    lifecycleScope.launch(Dispatchers.IO) {
        val json = bridgeGetModelPapersJson()
        resolveBridgePromise(targetWebView, callbackId, json)
    }
}

internal fun MainActivity.bridgeGetModelPaperJson(paperId: String): String {
    if (!isSafeBridgeSlug(paperId)) return "{}"
    return try {
        repository.getModelPaperRawJson(paperId)
    } catch (ex: Exception) {
        Log.e("WebAppBridge", "Unable to provide model paper $paperId", ex)
        "{}"
    }
}

internal fun MainActivity.bridgeGetModelPaperJsonAsync(
    targetWebView: WebView,
    paperId: String,
    callbackId: String?
) {
    lifecycleScope.launch(Dispatchers.IO) {
        val json = bridgeGetModelPaperJson(paperId)
        resolveBridgePromise(targetWebView, callbackId, json)
    }
}

internal fun MainActivity.bridgeGetPracticeBankJson(subjectId: String): String {
    if (!isSafeBridgeSlug(subjectId)) return "{}"
    return try {
        repository.getPracticeBankRawJson(subjectId)
    } catch (ex: Exception) {
        Log.e("WebAppBridge", "Unable to provide practice question bank for $subjectId", ex)
        "{}"
    }
}

internal fun MainActivity.bridgeGetPracticeBankJsonAsync(
    targetWebView: WebView,
    subjectId: String,
    callbackId: String?
) {
    lifecycleScope.launch(Dispatchers.IO) {
        val json = bridgeGetPracticeBankJson(subjectId)
        resolveBridgePromise(targetWebView, callbackId, json)
    }
}

internal fun MainActivity.bridgeGetTopicTaxonomyJson(): String = try {
    loadTopicTaxonomyJson()?.toString() ?: "{}"
} catch (ex: Exception) {
    Log.e("WebAppBridge", "Unable to provide topic taxonomy", ex)
    "{}"
}

internal fun MainActivity.bridgeGetTopicTaxonomyJsonAsync(targetWebView: WebView, callbackId: String?) {
    lifecycleScope.launch(Dispatchers.IO) {
        val json = bridgeGetTopicTaxonomyJson()
        resolveBridgePromise(targetWebView, callbackId, json)
    }
}

internal fun MainActivity.bridgePrintCustomHtmlDocument(html: String, jobName: String) {
    if (html.length > 5_000_000) return
    val host = this
    runOnUiThread {
        runUiSafely("Print practice paper") {
            if (html.isBlank()) {
                showActionError("The practice paper is empty.")
                return@runUiSafely
            }
            releaseTempPrintWebView()
            val safeName = sanitizeBridgePdfName(jobName, "BSEB_Practice_Paper_A4")
            val printWv = WebView(host).apply {
                setBackgroundColor(Color.WHITE)
                val settings = this.settings
                settings.javaScriptEnabled = false
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                @Suppress("DEPRECATION")
                settings.allowFileAccessFromFileURLs = false
                @Suppress("DEPRECATION")
                settings.allowUniversalAccessFromFileURLs = false
                @Suppress("DEPRECATION")
                settings.savePassword = false
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                runCatching {
                    if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
                        WebSettingsCompat.setAlgorithmicDarkeningAllowed(settings, false)
                    }
                    if (WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK)) {
                        @Suppress("DEPRECATION")
                        WebSettingsCompat.setForceDark(settings, WebSettingsCompat.FORCE_DARK_OFF)
                    }
                }
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean = true

                    override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
                        shouldInterceptOfflinePrintAsset(request)

                    override fun onRenderProcessGone(
                        view: WebView?,
                        detail: android.webkit.RenderProcessGoneDetail?
                    ): Boolean {
                        Log.e("MainActivity", "Practice paper WebView renderer exited")
                        if (view != null) {
                            (view.parent as? ViewGroup)?.removeView(view)
                            runCatching { view.destroy() }
                                .onFailure { Log.w("MainActivity", "Could not destroy print WebView", it) }
                        }
                        if (tempPrintWebView === view) tempPrintWebView = null
                        showActionError("The practice paper preview stopped unexpectedly.")
                        return true
                    }

                    override fun onPageFinished(view: WebView?, url: String?) {
                        if (view != null && !isFinishing && !isDestroyed) {
                            view.postDelayed({
                                if (!isFinishing && !isDestroyed && tempPrintWebView === view) {
                                    runUiSafely("Print practice paper") {
                                        PdfExportHelper.printWebView(host, view, safeName, false)
                                    }
                                }
                            }, 120L)
                        }
                    }
                }
            }
            tempPrintWebView = printWv
            attachOffscreenPrintWebView(printWv)
            printWv.loadDataWithBaseURL(APP_ASSETS_BASE_URL, html, "text/html", "UTF-8", null)
        }
    }
}

internal fun MainActivity.bridgeLaunchTestFromDashboard(configJson: String) {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        runUiSafely("Launch practice test") {
            val isDirect = runCatching {
                val obj = JSONObject(configJson)
                obj.optBoolean("directExam", false) || obj.optBoolean("returnToDashboard", false)
            }.getOrDefault(false)
            if (isDirect) {
                isDirectExamFromDashboard = true
                activeTabId = R.id.nav_tests
                updateTopBarVisibility()
                updateKeepScreenAwake()
                binding.dashboardWebViewContainer.visibility = View.GONE
                binding.notesTabContainer.visibility = View.GONE
                binding.revisionTabContainer.visibility = View.GONE
                binding.testsTabContainer.visibility = View.VISIBLE
                if (!testsWebViewReady) {
                    testsWebView?.visibility = View.INVISIBLE
                    binding.testsLoadingIndicator.visibility = View.VISIBLE
                }
                loadTestsPortal()
            } else {
                switchTab(R.id.nav_tests)
            }
            if (testsWebViewReady) {
                testsWebView?.visibility = View.VISIBLE
                dispatchTestLaunchJs(configJson)
            } else {
                pendingTestLaunchPayload = configJson
            }
        }
    }
}

internal fun MainActivity.bridgePrintActiveWebView(title: String?) {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        runUiSafely("Open native PDF Print sheet") {
            val printManager = getSystemService(Context.PRINT_SERVICE) as? android.print.PrintManager
            if (printManager == null) {
                showActionError("Android Print Service is unavailable on this device.")
                return@runUiSafely
            }
            val safeTitle = sanitizeBridgePdfName(title.orEmpty(), "AbhyasOS_A4_Report").removeSuffix(".pdf")
            val targetWebView = if (binding.notesTabContainer.visibility == View.VISIBLE && notesDocumentReady) {
                notesWebView
            } else {
                when (activeTabId) {
                    R.id.nav_revision -> revisionWebView
                    R.id.nav_tests -> testsWebView
                    else -> dashboardWebView
                }
            }
            if (targetWebView == null) {
                showActionError("Please wait for this page to finish loading before printing.")
                return@runUiSafely
            }
            val adapter = targetWebView.createPrintDocumentAdapter(safeTitle)
            val mediaSize = if (printState.isLandscape && targetWebView === notesWebView) {
                android.print.PrintAttributes.MediaSize.ISO_A4.asLandscape()
            } else {
                android.print.PrintAttributes.MediaSize.ISO_A4
            }
            val attrs = android.print.PrintAttributes.Builder()
                .setMediaSize(mediaSize)
                .setColorMode(android.print.PrintAttributes.COLOR_MODE_COLOR)
                .setMinMargins(android.print.PrintAttributes.Margins.NO_MARGINS)
                .build()
            printManager.print(safeTitle, adapter, attrs)
        }
    }
}

internal fun MainActivity.bridgeSaveSilentPdf(fileName: String) {
    val host = this
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        runUiSafely("Save silent A4 PDF") {
            runWhenNotesReady {
                val targetNotesWv = notesWebView ?: return@runWhenNotesReady
                val safeName = sanitizeBridgePdfName(fileName, buildExportFileName())
                PdfExportHelper.downloadWebViewPdfSilently(
                    host,
                    targetNotesWv,
                    safeName,
                    printState.isLandscape,
                    { savedPath ->
                        Toast.makeText(host, "✓ Saved: $savedPath", Toast.LENGTH_LONG).show()
                    },
                    { err -> showActionError(err) }
                )
            }
        }
    }
}

internal fun MainActivity.bridgeSaveCustomSilentPdf(html: String, fileName: String) {
    if (html.length > 5_000_000) return
    if (html.isBlank()) {
        bridgeSaveSilentPdf(fileName)
        return
    }
    val host = this
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        runUiSafely("Save custom silent A4 PDF") {
            releaseTempPrintWebView()
            val safeName = sanitizeBridgePdfName(fileName, "AbhyasOS_A4.pdf")
            val pdfWv = WebView(host).apply {
                setBackgroundColor(Color.WHITE)
                settings.javaScriptEnabled = false
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                @Suppress("DEPRECATION")
                settings.allowFileAccessFromFileURLs = false
                @Suppress("DEPRECATION")
                settings.allowUniversalAccessFromFileURLs = false
                @Suppress("DEPRECATION")
                settings.savePassword = false
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                runCatching {
                    if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
                        WebSettingsCompat.setAlgorithmicDarkeningAllowed(settings, false)
                    }
                    if (WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK)) {
                        @Suppress("DEPRECATION")
                        WebSettingsCompat.setForceDark(settings, WebSettingsCompat.FORCE_DARK_OFF)
                    }
                }
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean = true

                    override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? =
                        shouldInterceptOfflinePrintAsset(request)

                    override fun onPageFinished(view: WebView?, url: String?) {
                        if (view != null && !isFinishing && !isDestroyed) {
                            view.postDelayed({
                                if (!isFinishing && !isDestroyed && tempPrintWebView === view) {
                                    PdfExportHelper.downloadWebViewPdfSilently(
                                        host,
                                        view,
                                        safeName,
                                        false,
                                        { savedPath ->
                                            if (tempPrintWebView === view) releaseTempPrintWebView()
                                            Toast.makeText(host, "✓ Saved: $savedPath", Toast.LENGTH_LONG).show()
                                        },
                                        { err ->
                                            if (tempPrintWebView === view) releaseTempPrintWebView()
                                            showActionError(err)
                                        }
                                    )
                                }
                            }, 120L)
                        }
                    }
                }
            }
            tempPrintWebView = pdfWv
            attachOffscreenPrintWebView(pdfWv)
            pdfWv.loadDataWithBaseURL(APP_ASSETS_BASE_URL, html, "text/html", "UTF-8", null)
        }
    }
}

internal fun MainActivity.bridgeSharePdfFile(fileName: String) {
    val host = this
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        runUiSafely("Share Notes PDF") {
            runWhenNotesReady {
                val targetNotesWv = notesWebView ?: return@runWhenNotesReady
                val safeName = sanitizeBridgePdfName(fileName, buildExportFileName())
                PdfExportHelper.shareWebViewPdf(
                    host,
                    targetNotesWv,
                    safeName,
                    printState.isLandscape
                ) { err -> showActionError(err) }
            }
        }
    }
}
