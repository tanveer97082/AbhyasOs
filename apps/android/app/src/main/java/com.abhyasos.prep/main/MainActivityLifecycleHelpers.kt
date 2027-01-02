package com.abhyasos.prep

import android.Manifest
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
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
import com.google.android.material.dialog.MaterialAlertDialogBuilder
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
    // Dismiss Print Studio modal if showing, to avoid leaking the dialog/binding
    // references across activity destruction / config changes.
    runCatching { activeStudioDialog?.dismiss() }
    activeStudioBinding = null
    activeStudioDialog = null
    // Dismiss sign-out confirmation dialog if showing
    this@cleanupMainActivityResources.signOutDialog = null
    // Remove chapter search TextWatcher to avoid duplicate listeners on reader re-open
    this@cleanupMainActivityResources.chapterSearchTextWatcher?.let { watcher ->
        binding.notesReaderStage.etChapterSearchInput.removeTextChangedListener(watcher)
    }
    this@cleanupMainActivityResources.chapterSearchTextWatcher = null
    if (ebookDownloadReceiverRegistered) {
        runCatching { unregisterReceiver(ebookDownloadReceiver) }
        ebookDownloadReceiverRegistered = false
    }
    stopNativeVoiceDictation(notifyJs = false)
    exitNativeExamLockMode()
    closeActivePdfRendererSession()
    runCatching { activeInAppPdfDialog?.dismiss() }
    activeInAppPdfDialog = null
    runCatching { portalModalDialog?.dismiss() }
    portalModalDialog = null
    OfflineTtsManager.stop()
    runCatching { PdfExportHelper.shutdownIoExecutor() }
    tempPrintWebView = null
    listOfNotNull(
        dashboardWebView,
        revisionWebView,
        testsWebView,
        notesWebView,
        portalModalWebView,
    ).forEach { wv -> releaseWebView(wv) }
    dashboardWebView = null
    revisionWebView = null
    testsWebView = null
    notesWebView = null
    portalModalWebView = null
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
        refreshGoogleAuthTopBarChip()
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
    // Rationale before the system dialog: tell the user what the permission is for.
    val localeLang = if (resources.configuration.locales.size() > 0) resources.configuration.locales.get(0).language else "en"
    MaterialAlertDialogBuilder(this)
        .setTitle(if (localeLang == "en") "Enable AbhyasOS notifications?" else "अभ्यास ओएस सूचनाएं चालू करें?")
        .setMessage(
            if (localeLang == "en")
                "Allow AbhyasOS to send board exam notices and study reminders. You can change this anytime in Settings → Notifications."
            else
                "बोर्ड परीक्षा सूचनाएं और अध्ययन रिमाइंडर प्राप्त करने की अनुमति दें। इसे कभी भी सेटिंग्स → सूचनाओं से बदल सकते हैं।"
        )
        .setPositiveButton(if (localeLang == "en") "Allow" else "अनुमति दें") { _, _ ->
            prefs.edit().putBoolean("notif_perm_requested", true).apply()
            ActivityCompat.requestPermissions(this, arrayOf(perm), 7402)
        }
        .setNegativeButton(if (localeLang == "en") "Not now" else "फिर कभी नहीं") { _, _ ->
            prefs.edit().putBoolean("notif_perm_requested", true).apply()
        }
        .show()
}

internal fun MainActivity.handleImagePickerResult(uri: Uri?) {
    val slotId = pendingDiagramSlotId ?: return
    pendingDiagramSlotId = null
    if (uri != null) {
        injectPickedImageIntoWebView(slotId, uri)
    }
}

internal fun MainActivity.handleOcrCameraResult(success: Boolean) {
    val photoUri = pendingOcrPhotoUri
    pendingOcrPhotoUri = null
    if (success && photoUri != null) {
        runSelectedOcrOnUri(photoUri)
    }
}

internal fun MainActivity.handleCameraPermissionResult(granted: Boolean) {
    if (granted) {
        launchCameraOcrCapture()
    } else {
        Toast.makeText(
            this,
            "Camera permission denied — choose an image or scan screen instead.",
            Toast.LENGTH_SHORT
        ).show()
        ocrGalleryPickerLauncher.launch("image/*")
    }
}

internal fun MainActivity.handleAudioPermissionResult(granted: Boolean) {
    val cbId = pendingVoiceCallbackId
    val lang = pendingVoiceLangCode
    pendingVoiceCallbackId = ""
    if (granted && cbId.isNotBlank()) {
        launchNativeSpeechRecognizer(cbId, lang)
    } else if (cbId.isNotBlank()) {
        broadcastJsEvent(
            "if (window.onNativeVoiceDictationState) window.onNativeVoiceDictationState(${JSONObject.quote(cbId)}, 'error', 'Microphone permission denied');"
        )
        Toast.makeText(this, "Microphone permission is required for voice dictation.", Toast.LENGTH_SHORT).show()
    }
}

internal fun MainActivity.handleOverlayPermissionResult() {
    if (Settings.canDrawOverlays(this)) {
        AppPreferences.setFloatingAiBubbleEnabled(this, true)
        FloatingAiTutorService.start(this, pendingFloatingTutorText)
        pendingFloatingTutorText = ""
        pushNativeStateToWebViews()
        Toast.makeText(this, "🤖 System Floating AI Tutor active!", Toast.LENGTH_SHORT).show()
    } else {
        AppPreferences.setFloatingAiBubbleEnabled(this, false)
        pushNativeStateToWebViews()
    }
}

internal fun MainActivity.handleUnknownSourcesResult() {
    runUiSafely("Complete APK installation") {
        val apkFile = pendingInstallApkFile
        if (apkFile != null && apkFile.exists()) {
            when (val res = GitHubUpdater.installApk(this, apkFile)) {
                ApkInstallResult.InstallerLaunched -> {
                    pendingInstallApkFile = null
                }
                is ApkInstallResult.NeedsUnknownSourcesPermission -> {
                    Toast.makeText(
                        this,
                        "Please allow 'Install unknown apps' for AbhyasOS to finish updating.",
                        Toast.LENGTH_LONG
                    ).show()
                }
                is ApkInstallResult.Error -> {
                    Toast.makeText(this, res.message, Toast.LENGTH_LONG).show()
                }
            }
        }
    }
}

internal fun MainActivity.handleMainNewIntent(intent: Intent) {
    if (intent.action == MainActivity.ACTION_TRIGGER_TUTOR_OCR) {
        showOcrSourcePicker(callbackId = "floating_tutor")
    }
    if (intent.action == MainActivity.ACTION_SELECT_SCREEN_AREA) {
        binding.root.post { showScreenAreaCropOverlay() }
    }
    if (intent.getBooleanExtra("open_notices_drawer", false)) {
        intent.removeExtra("open_notices_drawer")
        binding.root.post { showOfficialBsebNoticesDrawer() }
    }
}

internal fun MainActivity.notifyExamFocusLostIfActive(reason: String) {
    if (!isExamModeActive || suppressExamFocusViolationForPicker || isChangingConfigurations) return
    val now = SystemClock.elapsedRealtime()
    if (now - lastExamFocusLostMs < 500L) return
    lastExamFocusLostMs = now
    val safeReason = reason.ifBlank { "app_switched" }
    broadcastJsEvent(
        "if (typeof window.onNativeExamFocusLost === 'function') window.onNativeExamFocusLost(${JSONObject.quote(safeReason)});"
    )
    val payload = JSONObject().apply { put("reason", safeReason) }.toString()
    dispatchNativeBridgeEvent("EXAM_FOCUS_LOST", payload)
}

internal fun MainActivity.logRedactedWebError(message: String?, stackTrace: String?) {
    val safeMsg = CrashLog.redactSensitiveText(message.orEmpty().take(500))
    if (BuildConfig.DEBUG) {
        val safeStack = CrashLog.redactSensitiveText(stackTrace.orEmpty().take(4000))
        Log.e("ExamPortal", "$safeMsg\n$safeStack")
    } else {
        Log.e("ExamPortal", safeMsg)
    }
}
