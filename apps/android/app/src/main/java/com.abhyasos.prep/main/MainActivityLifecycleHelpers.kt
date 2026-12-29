package com.abhyasos.prep

import android.Manifest
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.util.Log
import android.view.ViewGroup
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal fun MainActivity.handleEbookDownloadComplete(intent: Intent?) {
    if (intent?.action != DownloadManager.ACTION_DOWNLOAD_COMPLETE) return
    val downloadId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L)
    if (downloadId <= 0L) return
    val entry = activeEbookDownloadIds.remove(downloadId) ?: return
    val (ebookId, title) = entry
    downloadingEbookIds.remove(ebookId)

    val dm = getSystemService(Context.DOWNLOAD_SERVICE) as? DownloadManager
    lifecycleScope.launch(Dispatchers.IO) {
        var succeeded = isOfficialEbookDownloaded(ebookId)
        var reasonText = "Download failed"
        if (dm != null) {
            runCatching {
                dm.query(DownloadManager.Query().setFilterById(downloadId))?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        val statusCol = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS)
                        val localUriCol = cursor.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI)
                        if (statusCol >= 0) {
                            val st = cursor.getInt(statusCol)
                            if (st == DownloadManager.STATUS_SUCCESSFUL) {
                                val remoteUriCol = cursor.getColumnIndex(DownloadManager.COLUMN_URI)
                                val remoteUriStr = if (remoteUriCol >= 0) cursor.getString(remoteUriCol).orEmpty() else ""
                                val remoteAllowed = remoteUriStr.isBlank() || isOfficialEbookUrlAllowed(remoteUriStr)
                                if (remoteAllowed && !isOfficialEbookDownloaded(ebookId) && localUriCol >= 0) {
                                    val localUriStr = cursor.getString(localUriCol).orEmpty()
                                    if (localUriStr.isNotBlank()) {
                                        copyDownloadedEbookUriToPrivate(ebookId, Uri.parse(localUriStr))
                                    }
                                }
                                succeeded = isOfficialEbookDownloaded(ebookId)
                                if (!succeeded) {
                                    reasonText = "Invalid or unverified PDF download"
                                }
                            } else if (st == DownloadManager.STATUS_FAILED) {
                                succeeded = false
                                reasonText = "Download failed"
                            }
                        }
                    }
                }
            }
        }

        withContext(Dispatchers.Main) {
            if (isFinishing || isDestroyed) return@withContext
            val stStr = if (succeeded) "downloaded" else "error"
            val detailStr = if (succeeded) "" else reasonText
            broadcastJsEvent("if (window.onOfficialEbookStatus) window.onOfficialEbookStatus(${JSONObject.quote(ebookId)}, ${JSONObject.quote(stStr)}, ${JSONObject.quote(detailStr)});")
            if (notesMode == NotesMode.EBOOKS && activeEbookSubjectId != null) {
                renderEbooksChaptersSubpage()
            }
            Toast.makeText(
                this@handleEbookDownloadComplete,
                if (succeeded) "✓ Ready: ${title.ifBlank { ebookId }}" else "E-Book download failed. Please retry.",
                Toast.LENGTH_SHORT
            ).show()
        }
    }
}

internal fun MainActivity.tryCompleteEmailLinkIntent(intent: Intent?) {
    val data = intent?.data ?: return
    val url = data.toString()
    if (!url.contains("mode=signIn") && !url.contains("oobCode=")) return
    lifecycleScope.launch {
        val result = GoogleSignInManager.completeEmailLinkSignIn(this@tryCompleteEmailLinkIntent, url)
        val obj = runCatching { JSONObject(GoogleSignInManager.authStateJson(this@tryCompleteEmailLinkIntent)) }
            .getOrDefault(JSONObject())
        if (result.isSuccess) {
            refreshGoogleAuthTopBarChip()
            pushNativeStateToWebViews()
            val payload = obj.toString()
            if (dashboardWebViewReady) {
                broadcastJsEvent(
                    "if (window.onNativeGoogleAuthResult) " +
                        "window.onNativeGoogleAuthResult(${JSONObject.quote(payload)}); " +
                        "if (typeof window.completeEmailLinkSignIn === 'function') " +
                        "window.completeEmailLinkSignIn(${JSONObject.quote(url)});"
                )
            } else {
                pendingEmailLinkAuthPayload = payload
                pendingEmailLinkUrl = url
            }
            showActionError("Signed in! Welcome back.")
            switchTab(R.id.nav_dashboard)
        } else {
            val errMsg = result.exceptionOrNull()?.message ?: "Email sign-in link could not be completed."
            obj.put("error", errMsg)
            obj.put("emailLinkUrl", url)
            val payload = obj.toString()
            if (dashboardWebViewReady) {
                broadcastJsEvent(
                    "if (window.onNativeGoogleAuthResult) " +
                        "window.onNativeGoogleAuthResult(${JSONObject.quote(payload)}); " +
                        "if (typeof window.completeEmailLinkSignIn === 'function') " +
                        "window.completeEmailLinkSignIn(${JSONObject.quote(url)});"
                )
            } else {
                pendingEmailLinkAuthPayload = payload
                pendingEmailLinkUrl = url
            }
            showActionError(errMsg)
            switchTab(R.id.nav_dashboard)
        }
    }
}

internal fun MainActivity.loadInitialStudyDataAsync(launchIntent: Intent?) {
    lifecycleScope.launch {
        try {
            // B5b: bundled core index check only — full content files are
            // fetched on open directly from the PHP server by the portal.
            val hasBundledIndex = try {
                assets.open("notes_data/subjects_index.json").use { true }
            } catch (_: Exception) {
                false
            }
            if (!hasBundledIndex) {
                showActionError("Study materials not bundled in this build — connect to the internet; notes load directly from the server.")
            }
            val summaries = withContext(Dispatchers.IO) {
                repository.getSubjectSummaries()
            }
            subjectSummaries = summaries
            renderNotesSubjectsLanding()
            val visible = visibleSubjectSummaries()
            val savedDefault = AppPreferences.getDefaultSubjectId(this@loadInitialStudyDataAsync)
            val initialSummary = visible.firstOrNull { it.id == savedDefault } ?: visible.firstOrNull()
            if (initialSummary != null) {
                activeSubjectSummary = initialSummary
                activeSubject = initialSummary.toFullModel(emptyList())
                activeChapterId = initialSummary.chapterSummaries.firstOrNull()?.id ?: 1
                activeUnitId = initialSummary.units.firstOrNull()?.id.orEmpty()
            }
            loadDashboardPortal()
            requestNotificationPermissionIfNeeded()
            refreshUpdateReadyBanner()
            runUnifiedStartupUpdateCheck()
            if (FirebaseCommunityStore.isConfigured(this@loadInitialStudyDataAsync)) {
                lifecycleScope.launch(Dispatchers.IO) {
                    val stateJson = FirebaseCommunityStore.fetchLiveCommunityState(this@loadInitialStudyDataAsync).toString()
                    broadcastJsEvent(
                        "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('startup', ${JSONObject.quote(stateJson)});"
                    )
                }
            }
            if (launchIntent?.action == MainActivity.ACTION_TRIGGER_TUTOR_OCR) {
                showOcrSourcePicker(callbackId = "floating_tutor")
            }
            if (launchIntent?.action == MainActivity.ACTION_SELECT_SCREEN_AREA) {
                binding.root.post { showScreenAreaCropOverlay() }
            }
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e("MainActivity", "Unable to initialize offline study data", ex)
            showActionError("Study data is unavailable. Please reopen the app.")
            showNotesUnavailableMessage()
        }
    }
}

internal fun MainActivity.cleanupMainActivityResources() {
    subjectLoadJob?.cancel()
    notesRenderJob?.cancel()
    revisionPortalLoadJob?.cancel()
    testsPortalLoadJob?.cancel()
    tempPrintWebView?.let { webView ->
        runCatching {
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.stopLoading()
            webView.destroy()
        }.onFailure { Log.w("MainActivity", "Could not release temporary print WebView", it) }
    }
    if (ebookDownloadReceiverRegistered) {
        runCatching { unregisterReceiver(ebookDownloadReceiver) }
        ebookDownloadReceiverRegistered = false
    }
    stopNativeVoiceDictation(notifyJs = false)
    exitNativeExamLockMode()
    closeActivePdfRendererSession()
    runCatching { activeInAppPdfDialog?.dismiss() }
    activeInAppPdfDialog = null
    OfflineTtsManager.stop()
    runCatching { PdfExportHelper.shutdownIoExecutor() }
    tempPrintWebView = null
    listOfNotNull(
        dashboardWebView,
        revisionWebView,
        testsWebView,
        notesWebView,
    ).forEach { wv -> releaseWebView(wv) }
    dashboardWebView = null
    revisionWebView = null
    testsWebView = null
    notesWebView = null
}

internal fun MainActivity.handleMainOnResume() {
    listOfNotNull(dashboardWebView, notesWebView, revisionWebView, testsWebView).forEach { wv ->
        runCatching { wv.onResume() }
    }
    suppressExamFocusViolationForPicker = false
    // Phone Focus / DND may have changed while away — let the WebView
    // re-evaluate the Focus Mode launch gate immediately.
    broadcastJsEvent("if (typeof window.refreshPhoneFocusGate === 'function') window.refreshPhoneFocusGate();")
    if (isExamLockActive) {
        applyImmersiveExamSystemBars(true)
    }
    val envJson = buildExamEnvironmentStatusJson()
    broadcastJsEvent(
        "if (typeof window.onNativeExamEnvStatus === 'function') window.onNativeExamEnvStatus(${JSONObject.quote(envJson)});"
    )
    dispatchNativeBridgeEvent("PROTECTION_STATE_CHANGED", envJson)
    if (intent.getBooleanExtra("abhyasos_open_uninstall_approval", false)) {
        intent.removeExtra("abhyasos_open_uninstall_approval")
        broadcastJsEvent("if (typeof window.openUninstallApprovalDialog === 'function') window.openUninstallApprovalDialog();")
    }
    val savedMedium = AppPreferences.getStudyMedium(this)
    val savedLangSubject = AppPreferences.getActiveLanguageSubject(this)
    val savedHandwritten = AppPreferences.isHandwrittenFontEnabled(this)
    val savedPyqFilter = AppPreferences.getPyqFilterMode(this)
    val mediumChanged = savedMedium != printState.studyMedium
    val langSubjectChanged = savedLangSubject != activeLanguageSubject
    activeLanguageSubject = savedLangSubject

    val refreshedPrintState = printState.copy(
        studyMedium = savedMedium,
        useHandwrittenFont = savedHandwritten,
        pyqFilterMode = savedPyqFilter,
        realPhysicalScale = false
    )
    val printDefaultsChanged = refreshedPrintState != printState
    printState = refreshedPrintState

    runUiSafely("Refresh app UI") {
        reconcileActiveEbookDownloads()
        if (notesMode == NotesMode.EBOOKS && activeEbookSubjectId != null) {
            renderEbooksChaptersSubpage()
        }
        ExamCountdownWidgetProvider.updateAllWidgets(this)
        applyLiveThemeToUi()
        applyMediumLocalizationToChrome()
        updateChapterUnitPickerLabel()
        updateKeepScreenAwake()
        renderNotesSubjectsLanding()
        if (notesLevel == NotesLevel.UNITS) {
            renderNotesUnitsBrowser()
        }
        val curSubId = activeSubjectSummary?.id
        if (curSubId != null && !AppPreferences.isSubjectEnabled(this, curSubId)) {
            val replacement = visibleSubjectSummaries().firstOrNull { it.id == savedLangSubject.prefValue }
                ?: visibleSubjectSummaries().firstOrNull()
            if (replacement != null) {
                activeSubjectSummary = replacement
                activeSubject = replacement.toFullModel(emptyList())
                if (notesLevel != NotesLevel.SUBJECTS) {
                    showNotesLevel(NotesLevel.SUBJECTS)
                }
            }
        }
        if (mediumChanged || langSubjectChanged) {
            pushNativeStateToWebViews()
        }
        if (printDefaultsChanged && activeSubject != null && activeTabId == R.id.nav_notes && notesLevel == NotesLevel.READER) {
            renderNotesDocument()
        }
        val latestOtaVersion = AppPreferences.getOtaBundleVersion(this)
        if (latestOtaVersion != appliedOtaBundleVersion) {
            reloadAllPortalsAfterOtaUpdate(
                updatedBundleVersion = latestOtaVersion,
                toastMessage = null
            )
        } else {
            when (activeTabId) {
                R.id.nav_dashboard -> {
                    if (dashboardWebView == null) {
                        loadDashboardPortal()
                    } else if (dashboardWebViewReady) {
                        dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                    }
                }
                R.id.nav_community -> {
                    if (dashboardWebView == null) {
                        ensureDashboardWebView()?.let { wv ->
                            val communityUrl = "${APP_ASSETS_BASE_URL}portal/community.html"
                            dashboardPortalLoaded = false
                            dashboardWebViewReady = false
                            recordTrustedWebViewUrl(wv, communityUrl)
                            wv.loadUrl(communityUrl)
                        }
                    }
                }
                R.id.nav_revision -> if (revisionWebView == null) loadRevisionPortal()
                R.id.nav_tests -> if (testsWebView == null) loadTestsPortal()
                R.id.nav_notes -> {
                    if (notesMode == NotesMode.A4_NOTES && notesLevel == NotesLevel.READER && notesWebView == null && activeSubject != null) {
                        renderNotesDocument()
                    }
                }
            }
        }
        if (FirebaseCommunityStore.isConfigured(this)) {
            lifecycleScope.launch(Dispatchers.IO) {
                val commJson = FirebaseCommunityStore.fetchLiveCommunityState(this@handleMainOnResume).toString()
                broadcastJsEvent(
                    "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('resume_sync', ${JSONObject.quote(commJson)});"
                )
            }
        }
        refreshUpdateReadyBanner()
    }
}

internal fun MainActivity.requestNotificationPermissionIfNeeded() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
    val perm = Manifest.permission.POST_NOTIFICATIONS
    if (ContextCompat.checkSelfPermission(this, perm) == PackageManager.PERMISSION_GRANTED) return
    val prefs = getPreferences(AppCompatActivity.MODE_PRIVATE)
    if (prefs.getBoolean("notif_perm_requested", false)) return
    prefs.edit().putBoolean("notif_perm_requested", true).apply()
    ActivityCompat.requestPermissions(this, arrayOf(perm), 7402)
}
