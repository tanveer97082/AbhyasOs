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
import com.bseb.revisionnotes.BuildConfig
import com.bseb.revisionnotes.databinding.ActivityMainBinding
import com.bseb.revisionnotes.databinding.DialogPrintStudioBinding
import com.bseb.revisionnotes.databinding.DialogSearchablePickerBinding
import com.bseb.revisionnotes.theme.NativeThemePalette
import com.bseb.revisionnotes.theme.NativeThemePaletteResolver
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

/**
 * Primary native Android controller for Bihar Board Notes Pro.
 * Coordinates:
 * - Slim 46dp top app bar displaying "Bihar Board Notes Pro" / "बिहार बोर्ड नोट्स प्रो" and Settings
 * - 4-Tab Bottom Navigation: Dashboard, A4 Notes, Quick Revision, Tests & Sets
 * - Progressive 3-Level A4 Notes (Subject Cards -> Expandable Unit Accordions -> Full-Screen Reader)
 * - Theme-aware Hierarchical Bottom-Sheet Picker (Subject -> Unit -> Multi-Chapter)
 * - Streamlined Print Studio with top-bar Print & Save A4 PDF buttons (strictly Pure White A4 output)
 */
internal enum class NotesLevel {
    SUBJECTS,
    UNITS,
    READER
}

internal enum class NotesMode {
    A4_NOTES,
    EBOOKS
}

class MainActivity : AppCompatActivity() {

    internal lateinit var binding: ActivityMainBinding
    internal lateinit var repository: NotesRepository

    internal var subjectSummaries: List<SubjectSummaryModel> = emptyList()
    internal var activeSubject: SubjectFullModel? = null
    internal var activeSubjectSummary: SubjectSummaryModel? = null
    internal var activeScope: ExportScope = ExportScope.SINGLE
    internal var activeUnitId: String = ""
    internal var activeChapterId: Int = 1
    internal val customSelectedChapterIds: MutableSet<Int> = linkedSetOf()
    internal val selectedNotesTopicIds: MutableSet<String> = linkedSetOf()
    internal var activeFocusedTopicsByChapter: Map<Int, List<String>> = emptyMap()
    internal var cachedTopicTaxonomyJson: JSONObject? = null
    internal var activeCompletionPopView: View? = null
    internal val expandedUnitIds: MutableSet<String> = linkedSetOf()
    internal var notesLevel: NotesLevel = NotesLevel.SUBJECTS
    internal var notesMode: NotesMode = NotesMode.A4_NOTES
    internal var activeEbookSubjectId: String? = null
    internal var officialEbooksCatalogJson: JSONObject? = null
    internal var cachedNoticesJson: JSONArray? = null
    internal var lastStatusBarTopInset: Int = 0
    internal val activeEbookDownloadIds = HashMap<Long, Pair<String, String>>()
    internal val downloadingEbookIds = HashSet<String>()
    internal var ebookDownloadReceiverRegistered: Boolean = false
    internal var isFullScreenReading: Boolean = false
    internal var isExamModeActive: Boolean = false
    internal var isExamLockActive: Boolean = false
    internal var dndModifiedForExam: Boolean = false
    internal var previousDndFilter: Int = NotificationManager.INTERRUPTION_FILTER_ALL
    internal var suppressExamFocusViolationForPicker: Boolean = false
    internal var floatingAiPausedForExam: Boolean = false
    internal var speechRecognizer: SpeechRecognizer? = null
    internal var activeVoiceCallbackId: String = ""
    internal var pendingVoiceCallbackId: String = ""
    internal var pendingVoiceLangCode: String = "hi-IN"
    internal var isVoiceListening: Boolean = false
    internal var pendingOpenTestHistoryHub: Boolean = false
    internal var cachedCompletedTestsCount: Int = 0
    internal var liveExamStatusBarOverride: Int? = null
    internal var liveExamLightBarsOverride: Boolean? = null
    internal val activePdfLock = Any()
    internal var activePdfDescriptor: ParcelFileDescriptor? = null
    internal var activePdfRenderer: PdfRenderer? = null
    internal var activePdfEbookId: String? = null
    internal var activeInAppPdfDialog: Dialog? = null

    internal fun isLightColorInt(color: Int): Boolean =
        NativeThemePaletteResolver.isLightColorInt(color)

    internal fun resolveNativeThemePalette(): NativeThemePalette =
        NativeThemePaletteResolver.resolve(this)

    internal val ebookDownloadReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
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
                        this@MainActivity,
                        if (succeeded) "✓ Ready: ${title.ifBlank { ebookId }}" else "E-Book download failed. Please retry.",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
    }

    internal var activeTabId: Int = R.id.nav_dashboard
    internal var printState: PrintOptimizerState = PrintOptimizerState()
    internal var pendingDiagramSlotId: String? = null
    internal var pendingTestLaunchPayload: String? = null
    internal var pendingRevisionContext: Pair<String, Int>? = null
    internal var pendingOpenFormulaSheet: Boolean = false
    internal var testsWebViewReady: Boolean = false
    internal var isDirectExamFromDashboard: Boolean = false
    internal var revisionWebViewReady: Boolean = false
    internal var dashboardWebViewReady: Boolean = false
    internal var notesRenderedOnce: Boolean = false
    internal var notesDocumentReady: Boolean = false
    internal var dashboardPortalLoaded: Boolean = false
    internal var revisionPortalLoaded: Boolean = false
    internal var testsPortalLoaded: Boolean = false
    internal var isProgrammaticTabSelect: Boolean = false
    internal var isSyncingStudioModal: Boolean = false
    internal var activeLanguageSubject: ActiveLanguageSubject = ActiveLanguageSubject.HINDI
    internal var subjectLoadJob: Job? = null
    internal var notesRenderJob: Job? = null
    internal var revisionPortalLoadJob: Job? = null
    internal var testsPortalLoadJob: Job? = null
    internal var pendingNotesAction: (() -> Unit)? = null
    internal var renderRequestId: Int = 0
    internal var expectedNotesUrl: String? = null
    internal var rendererRecoveryAttempts: Int = 0
    internal var appliedOtaBundleVersion: String = ""

    internal var activeStudioBinding: DialogPrintStudioBinding? = null
    internal var activeStudioDialog: BottomSheetDialog? = null
    internal var tempPrintWebView: WebView? = null
    internal var pendingInstallApkFile: File? = null
    internal var pendingOcrPhotoUri: Uri? = null
    internal var pendingOcrCallbackId: String = ""
    internal var pendingOcrUseUrdu: Boolean = false
    internal var lastOcrImageDataUrl: String = ""
    internal var lastExamFocusLostMs: Long = 0L
    internal var pendingFloatingTutorText: String = ""
    internal var inAppTutorDialog: BottomSheetDialog? = null
    internal var inAppTutorInput: EditText? = null
    internal var inAppTutorOutput: TextView? = null
    internal var inAppTutorBadge: TextView? = null
    internal var navDrawerDialog: Dialog? = null
    internal var screenCropDialog: Dialog? = null

    internal fun visibleSubjectSummaries(): List<SubjectSummaryModel> {
        return subjectSummaries.filter { AppPreferences.isSubjectEnabled(this, it.id) }
    }

    internal val imagePickerLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        val slotId = pendingDiagramSlotId ?: return@registerForActivityResult
        pendingDiagramSlotId = null
        if (uri != null) {
            injectPickedImageIntoWebView(slotId, uri)
        }
    }

    internal val ocrGalleryPickerLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            runSelectedOcrOnUri(uri)
        }
    }

    internal val ocrCameraLauncher = registerForActivityResult(
        ActivityResultContracts.TakePicture()
    ) { success: Boolean ->
        val photoUri = pendingOcrPhotoUri
        pendingOcrPhotoUri = null
        if (success && photoUri != null) {
            runSelectedOcrOnUri(photoUri)
        }
    }

    internal val cameraPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted: Boolean ->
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

    internal val audioPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted: Boolean ->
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

    internal val overlayPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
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

    internal val unknownSourcesLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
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
                            "Please allow 'Install unknown apps' for BSEB Saarthi to finish updating.",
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

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.action == ACTION_TRIGGER_TUTOR_OCR) {
            showOcrSourcePicker(callbackId = "floating_tutor")
        }
        if (intent.action == ACTION_SELECT_SCREEN_AREA) {
            binding.root.post { showScreenAreaCropOverlay() }
        }
        tryCompleteEmailLinkIntent(intent)
        if (intent.getBooleanExtra("open_notices_drawer", false)) {
            intent.removeExtra("open_notices_drawer")
            binding.root.post { showOfficialBsebNoticesDrawer() }
        }
    }

    private fun tryCompleteEmailLinkIntent(intent: Intent?) {
        val data = intent?.data ?: return
        val url = data.toString()
        if (!url.contains("mode=signIn")) return
        lifecycleScope.launch {
            val result = GoogleSignInManager.completeEmailLinkSignIn(this@MainActivity, url)
            if (result.isSuccess) {
                refreshGoogleAuthTopBarChip()
                pushNativeStateToWebViews()
                val payload = GoogleSignInManager.authStateJson(this@MainActivity)
                broadcastJsEvent(
                    "if (window.onNativeGoogleAuthResult) " +
                        "window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
                )
                showActionError("Signed in! Welcome back.")
                switchTab(R.id.nav_dashboard)
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        rendererRecoveryAttempts = savedInstanceState?.getInt(KEY_RENDERER_RECOVERY_ATTEMPTS) ?: 0
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        CrashLog.install(this)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)
        SystemBarInsets.apply(window, binding.rootContainer, binding.topAppBar.root, binding.bottomNav) { topInset ->
            lastStatusBarTopInset = topInset
            updateTopBarVisibility()
        }
        CrashLog.showPreviousCrashNotice(this)

        repository = NotesRepository(this)
        printState = AppPreferences.buildInitialPrintState(this).copy(realPhysicalScale = false)
        activeLanguageSubject = AppPreferences.getActiveLanguageSubject(this)
        appliedOtaBundleVersion = AppPreferences.getOtaBundleVersion(this)

        // A newer APK must never load the previous build's OTA bundle: wipe
        // ota_bundle/ + ota_staging/ (filesDir survives reinstalls) and clear
        // the WebView cache before the first portal load of this build.
        val otaWipedForApkUpgrade = runCatching {
            OtaBundleManager.clearStaleOtaBundleOnApkUpgrade(this)
        }.getOrDefault(false)

        runUiSafely("Initialize WebView") { configureWebViews() }
        if (otaWipedForApkUpgrade) {
            appliedOtaBundleVersion = ""
            runCatching {
                binding.dashboardWebView.clearCache(true)
                binding.notesReaderStage.notesWebView.clearCache(true)
                binding.revisionWebView.clearCache(true)
                binding.testsWebView.clearCache(true)
            }
        }
        setupTopBar()
        setupNotesNavigationAndUtilities()
        setupBottomNavigation()
        setupBackHandler()
        registerEbookDownloadReceiver()
        refreshOfficialNoticesBadgeAsync()

        showNotesLevel(NotesLevel.SUBJECTS)
        switchTab(R.id.nav_dashboard)
        runUiSafely("Apply app theme") { applyLiveThemeToUi() }
        if (intent?.getBooleanExtra("open_notices_drawer", false) == true) {
            intent.removeExtra("open_notices_drawer")
            binding.root.post { showOfficialBsebNoticesDrawer() }
        }
        tryCompleteEmailLinkIntent(intent)

        lifecycleScope.launch {
            try {
                if (!OtaBundleManager.hasLocalNotesData(this@MainActivity)) {
                    val dp = resources.displayMetrics.density
                    val pad = (20 * dp).roundToInt()
                    val box = LinearLayout(this@MainActivity).apply {
                        orientation = LinearLayout.VERTICAL
                        setPadding(pad, pad, pad, pad)
                    }
                    val tvStatus = createInitialOtaSyncTextView()
                    val progressBar = ProgressBar(this@MainActivity, null, android.R.attr.progressBarStyleHorizontal).apply {
                        max = 100
                        isIndeterminate = true
                        layoutParams = LinearLayout.LayoutParams(
                            LinearLayout.LayoutParams.MATCH_PARENT,
                            LinearLayout.LayoutParams.WRAP_CONTENT
                        ).apply { topMargin = (12 * dp).roundToInt() }
                    }
                    box.addView(tvStatus)
                    box.addView(progressBar)
                    val syncDialog = MaterialAlertDialogBuilder(this@MainActivity)
                        .setTitle("Setting up Study Materials")
                        .setView(box)
                        .setCancelable(false)
                        .create()
                    syncDialog.show()
                    val startMs = android.os.SystemClock.elapsedRealtime()
                    val syncRes = withContext(Dispatchers.IO) {
                        OtaBundleManager.checkAndSyncOtaBundle(this@MainActivity) { done, total, _ ->
                            runOnUiThread {
                                if (!isFinishing && !isDestroyed && total > 0) {
                                    progressBar.isIndeterminate = false
                                    val pct = ((done * 100) / total).coerceIn(0, 100)
                                    progressBar.progress = pct
                                    val elapsedSec = ((android.os.SystemClock.elapsedRealtime() - startMs) / 1000.0).coerceAtLeast(0.5)
                                    val etaSec = if (done > 2) (((total - done) * elapsedSec) / done).roundToInt().coerceAtLeast(1) else 0
                                    updateOtaSyncProgressLabel(tvStatus, done, total, pct, etaSec)
                                }
                            }
                        }
                    }
                    runCatching { syncDialog.dismiss() }
                    if (syncRes.status == OtaSyncResult.Status.FAILED) {
                        showActionError("Initial study data download failed. Check internet & reopen app.")
                    }
                }
                val summaries = withContext(Dispatchers.IO) {
                    repository.getSubjectSummaries()
                }
                subjectSummaries = summaries
                renderNotesSubjectsLanding()
                val visible = visibleSubjectSummaries()
                val savedDefault = AppPreferences.getDefaultSubjectId(this@MainActivity)
                val initialSummary = visible.firstOrNull { it.id == savedDefault } ?: visible.firstOrNull()
                if (initialSummary != null) {
                    activeSubjectSummary = initialSummary
                    activeSubject = initialSummary.toFullModel(emptyList())
                    activeChapterId = initialSummary.chapterSummaries.firstOrNull()?.id ?: 1
                    activeUnitId = initialSummary.units.firstOrNull()?.id.orEmpty()
                }
                loadDashboardPortal()
                refreshUpdateReadyBanner()
                runUnifiedStartupUpdateCheck()
                lifecycleScope.launch(Dispatchers.IO) {
                    val stateJson = FirebaseCommunityStore.fetchLiveCommunityState(this@MainActivity).toString()
                    broadcastJsEvent(
                        "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('startup', ${JSONObject.quote(stateJson)});"
                    )
                }
                if (intent?.action == ACTION_TRIGGER_TUTOR_OCR) {
                    showOcrSourcePicker(callbackId = "floating_tutor")
                }
                if (intent?.action == ACTION_SELECT_SCREEN_AREA) {
                    binding.root.post { showScreenAreaCropOverlay() }
                }
            } catch (ex: kotlinx.coroutines.CancellationException) {
                throw ex
            } catch (ex: Exception) {
                Log.e("MainActivity", "Unable to initialize offline study data", ex)
                showActionError("Study data is unavailable. Please reopen the app.")
                showNotesUnavailableMessage()
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putInt(KEY_RENDERER_RECOVERY_ATTEMPTS, rendererRecoveryAttempts)
        super.onSaveInstanceState(outState)
    }

    override fun onDestroy() {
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
        tempPrintWebView = null
        super.onDestroy()
    }

    internal fun notifyExamFocusLostIfActive(reason: String) {
        if (!isExamModeActive || suppressExamFocusViolationForPicker || isChangingConfigurations) return
        val now = android.os.SystemClock.elapsedRealtime()
        if (now - lastExamFocusLostMs < 500L) return
        lastExamFocusLostMs = now
        val safeReason = reason.ifBlank { "app_switched" }
        broadcastJsEvent(
            "if (typeof window.onNativeExamFocusLost === 'function') window.onNativeExamFocusLost(${JSONObject.quote(safeReason)});"
        )
        val payload = JSONObject().apply { put("reason", safeReason) }.toString()
        dispatchNativeBridgeEvent("EXAM_FOCUS_LOST", payload)
    }

    override fun onPause() {
        super.onPause()
        notifyExamFocusLostIfActive("app_switched")
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (!hasFocus) {
            notifyExamFocusLostIfActive("window_focus_lost")
        } else if (isExamLockActive) {
            applyImmersiveExamSystemBars(true)
        }
    }

    override fun onStart() {
        super.onStart()
        // Native Phone Focus state may have changed while away — push a live
        // re-check into the WebView (FOCUS_ACTIVE / FOCUS_OFF + paused apps).
        broadcastJsEvent("if (typeof window.refreshPhoneFocusGate === 'function') window.refreshPhoneFocusGate();")
    }

    override fun onResume() {
        super.onResume()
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
            } else if (dashboardWebViewReady) {
                binding.dashboardWebView.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
            }
            lifecycleScope.launch(Dispatchers.IO) {
                val commJson = FirebaseCommunityStore.fetchLiveCommunityState(this@MainActivity).toString()
                broadcastJsEvent(
                    "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('resume_sync', ${JSONObject.quote(commJson)});"
                )
            }
            refreshUpdateReadyBanner()
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        runUiSafely("Refresh app theme") { applyLiveThemeToUi() }
    }


    @SuppressLint("SetTextI18n")
    private fun createInitialOtaSyncTextView(): TextView = TextView(this).apply {
        text = "Connecting to GitHub (~5 MB)..."
        textSize = 13.5f
    }

    @SuppressLint("SetTextI18n")
    private fun updateOtaSyncProgressLabel(
        tvStatus: TextView,
        done: Int,
        total: Int,
        pct: Int,
        etaSec: Int
    ) {
        val etaLabel = if (etaSec > 0) " · ~${etaSec}s left" else ""
        tvStatus.text = "Syncing offline notes: $done / $total ($pct%)$etaLabel"
    }

    internal fun logRedactedWebError(message: String?, stackTrace: String?) {
        val safeMsg = CrashLog.redactSensitiveText(message.orEmpty().take(500))
        if (BuildConfig.DEBUG) {
            val safeStack = CrashLog.redactSensitiveText(stackTrace.orEmpty().take(4000))
            Log.e("ExamPortal", "$safeMsg\n$safeStack")
        } else {
            Log.e("ExamPortal", safeMsg)
        }
    }


    inner class NotesReaderBridge(private val hostWebView: WebView) {
        @JavascriptInterface
        fun pickDiagramImage(slotId: String?) {
            val cleanSlot = slotId.orEmpty()
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Choose diagram image") {
                    if (cleanSlot.isBlank()) {
                        showActionError("This diagram slot is unavailable.")
                        return@runUiSafely
                    }
                    pendingDiagramSlotId = cleanSlot
                    imagePickerLauncher.launch("image/*")
                }
            }
        }

        @JavascriptInterface
        fun pickDiagramPhoto(slotId: String?) = pickDiagramImage(slotId)

        @JavascriptInterface
        fun reportWebError(message: String?, stackTrace: String?) =
            logRedactedWebError(message, stackTrace)
    }


    open inner class StudyPortalBridge(protected val hostWebView: WebView) {
        @JavascriptInterface
        fun isDarkThemeActive(): Boolean = AppPreferences.isDarkThemeActive(this@MainActivity)

        @JavascriptInterface
        fun getThemeMode(): String = AppPreferences.getResolvedThemeKey(this@MainActivity)

        @JavascriptInterface
        fun setThemeMode(modeValue: String?): String {
            val chosen = AppThemeMode.fromPref(modeValue)
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                if (AppPreferences.getThemeMode(this@MainActivity) != chosen) {
                    AppPreferences.setThemeMode(this@MainActivity, chosen)
                }
                applyLiveThemeToUi(pushToWebViews = true)
            }
            return chosen.prefValue
        }

        @JavascriptInterface
        fun syncAppTheme(themeId: String?, statusBarHex: String?, isLightTheme: Boolean): String =
            bridgeSyncAppTheme(themeId, statusBarHex, isLightTheme)

        @JavascriptInterface
        fun cycleStudyTheme(): String {
            val next = AppPreferences.cycleStudyReadingTheme(this@MainActivity)
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                applyLiveThemeToUi()
            }
            return next.prefValue
        }

        @JavascriptInterface
        fun getCustomAccentHex(): String = AppPreferences.getCustomAccentHex(this@MainActivity)

        @JavascriptInterface
        fun getUiScale(): Float = AppPreferences.getUiScale(this@MainActivity)

        @JavascriptInterface
        fun getEnabledSubjectsJson(): String = AppPreferences.getEnabledSubjectsJson(this@MainActivity)

        @JavascriptInterface
        fun getStudyMedium(): String = AppPreferences.getStudyMedium(this@MainActivity).prefValue

        @JavascriptInterface
        fun getActiveLanguageSubject(): String = AppPreferences.getActiveLanguageSubject(this@MainActivity).prefValue

        @JavascriptInterface
        fun getPrintSettingsJson(): String = AppPreferences.getPrintSettingsJson(this@MainActivity)

        @JavascriptInterface
        fun savePrintSettingsJson(json: String) = bridgeSavePrintSettingsJson(json)

        @JavascriptInterface
        fun getQuickRevisionJson(): String = AppPreferences.getQuickRevisionJson(this@MainActivity)

        @JavascriptInterface
        fun saveQuickRevisionJson(json: String) {
            if (json.length <= 2_000_000) AppPreferences.saveQuickRevisionJson(this@MainActivity, json)
        }

        @JavascriptInterface
        fun getDefaultPracticeMode(): String = AppPreferences.getDefaultPracticeMode(this@MainActivity)

        @JavascriptInterface
        fun performOptionHapticFeedback() = this@MainActivity.performOptionHapticFeedback()

        @JavascriptInterface
        fun getSubjectsIndexJson(): String = bridgeGetSubjectsIndexJson()

        @JavascriptInterface
        fun getSubjectJson(subjectId: String, chapterIdsJson: String): String =
            bridgeGetSubjectJson(subjectId, chapterIdsJson)

        @JavascriptInterface
        fun getModelPapersJson(): String = bridgeGetModelPapersJson()

        @JavascriptInterface
        fun getModelPaperJson(paperId: String): String = bridgeGetModelPaperJson(paperId)

        @JavascriptInterface
        fun getPracticeBankJson(subjectId: String): String = bridgeGetPracticeBankJson(subjectId)

        @JavascriptInterface
        fun getTopicTaxonomyJson(): String = bridgeGetTopicTaxonomyJson()

        @JavascriptInterface
        fun printCustomHtmlDocument(html: String, jobName: String) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgePrintCustomHtmlDocument(html, jobName)
                }
            }
        }

        @JavascriptInterface
        fun reportWebError(message: String?, stackTrace: String?) =
            logRedactedWebError(message, stackTrace)

        @JavascriptInterface
        fun getAnalyticsJson(): String = AppPreferences.getAnalyticsJson(this@MainActivity)

        @JavascriptInterface
        fun saveAnalyticsJson(json: String) {
            if (json.length > 2_000_000) return
            AppPreferences.saveAnalyticsJson(this@MainActivity, json)
            runOnUiThread {
                if (!isFinishing && !isDestroyed && dashboardWebViewReady) {
                    binding.dashboardWebView.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                }
            }
        }

        @JavascriptInterface
        fun getBookmarksJson(): String = AppPreferences.getBookmarksJson(this@MainActivity)

        @JavascriptInterface
        fun saveBookmarksJson(json: String) {
            if (json.length > 1_000_000) return
            AppPreferences.saveBookmarksJson(this@MainActivity, json)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                updateBookmarkButtonUi()
                if (dashboardWebViewReady) {
                    binding.dashboardWebView.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                }
            }
        }

        @JavascriptInterface
        fun removeBookmark(subjectId: String, chapterId: Int) {
            AppPreferences.removeChapterBookmark(this@MainActivity, subjectId, chapterId)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                updateBookmarkButtonUi()
                if (dashboardWebViewReady) {
                    binding.dashboardWebView.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                }
            }
        }

        @JavascriptInterface
        fun getCompletedChaptersJson(): String = AppPreferences.getCompletedChaptersJson(this@MainActivity)

        @JavascriptInterface
        fun saveCompletedChaptersJson(json: String) {
            if (json.length > 500_000) return
            AppPreferences.saveCompletedChaptersJson(this@MainActivity, json)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                updateCompleteChapterButtonUi()
                if (notesLevel == NotesLevel.SUBJECTS) renderNotesSubjectsLanding()
                if (notesLevel == NotesLevel.UNITS) renderNotesUnitsBrowser()
                if (dashboardWebViewReady) {
                    binding.dashboardWebView.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                }
            }
        }

        @JavascriptInterface
        fun getSavedQuestionsJson(): String = AppPreferences.getSavedQuestionsJson(this@MainActivity)

        @JavascriptInterface
        fun saveSavedQuestionsJson(json: String) {
            if (json.length <= 2_000_000) AppPreferences.saveSavedQuestionsJson(this@MainActivity, json)
        }

        @JavascriptInterface
        fun openChapterNotes(subjectId: String, chapterId: Int) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                activeScope = ExportScope.SINGLE
                loadSubject(subjectId, initialChapterId = chapterId, switchToNotes = true)
            }
        }

        @JavascriptInterface
        fun openRevisionTab(subjectId: String, chapterId: Int) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Open Quick Revision") {
                    switchTab(R.id.nav_revision)
                    if (revisionWebViewReady) dispatchRevisionContextJs(subjectId, chapterId)
                    else pendingRevisionContext = subjectId to chapterId
                }
            }
        }

        @JavascriptInterface
        fun openPrintStudioFromWeb() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Open Print Studio") { showPrintStudioModal() }
            }
        }

        @JavascriptInterface
        fun openSettingsFromWeb() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Open Settings") { openSettingsScreen() }
            }
        }

        @JavascriptInterface
        fun openSettings() = openSettingsFromWeb()

        @JavascriptInterface
        fun openNotices() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Open Official BSEB 2027 Notices") { showOfficialBsebNoticesDrawer() }
            }
        }

        @JavascriptInterface
        fun getUnreadNoticesCount(): Int = countUnreadOfficialNotices()

        @JavascriptInterface
        fun exportPdfReport(title: String?) = printActiveWebView(title)

        @JavascriptInterface
        fun printActiveWebView(title: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgePrintActiveWebView(title)
                }
            }
        }

        @JavascriptInterface
        fun exportA4PdfFromWeb() = downloadA4PdfFromWeb()

        @JavascriptInterface
        fun downloadA4PdfFromWeb() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Download A4 PDF") { runWhenNotesReady { triggerA4SaveExport() } }
            }
        }

        @JavascriptInterface
        fun shareA4PdfFromWeb() {
            confirmSensitiveBridgeAction(
                webView = hostWebView,
                requiredTabId = null,
                title = "Share Notes PDF",
                message = "Export and share the current A4 notes PDF with another app?",
                positiveLabel = "Share PDF"
            ) {
                runUiSafely("Share Notes PDF") { runWhenNotesReady { triggerA4ShareExport() } }
            }
        }

        @JavascriptInterface
        fun saveSilentPdf() = downloadA4PdfFromWeb()

        @JavascriptInterface
        fun saveSilentPdf(fileName: String) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeSaveSilentPdf(fileName)
                }
            }
        }

        @JavascriptInterface
        fun saveSilentPdf(html: String, fileName: String) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeSaveCustomSilentPdf(html, fileName)
                }
            }
        }

        @JavascriptInterface
        fun sharePdfFile() = shareA4PdfFromWeb()

        @JavascriptInterface
        fun sharePdfFile(fileName: String) {
            val safeName = sanitizeBridgePdfName(fileName, "Notes_A4.pdf")
            confirmSensitiveBridgeAction(
                webView = hostWebView,
                requiredTabId = null,
                title = "Share PDF File",
                message = "Export and share \"$safeName\" with another app?",
                positiveLabel = "Share PDF"
            ) {
                bridgeSharePdfFile(fileName)
            }
        }

        @JavascriptInterface
        fun captureAndRecognizeAnswer() = captureAndRecognizeAnswer("answer_ocr")

        @JavascriptInterface
        fun captureAndRecognizeAnswer(callbackId: String?) {
            val safeCallback = callbackId.orEmpty().ifBlank { "answer_ocr" }
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                suppressExamFocusViolationForPicker = true
                runUiSafely("Scan answer with ML Kit OCR") { showOcrSourcePicker(safeCallback) }
            }
        }

        @JavascriptInterface
        fun capturePhotoOcr(lang: String?) = capturePhotoOcr("answer_ocr", lang)

        @JavascriptInterface
        fun capturePhotoOcr(callbackId: String?, lang: String?) {
            val safeCallback = callbackId.orEmpty().ifBlank { "answer_ocr" }
            val useUrdu = lang.orEmpty().trim().lowercase(Locale.US).startsWith("ur")
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                suppressExamFocusViolationForPicker = true
                pendingOcrCallbackId = safeCallback
                pendingOcrUseUrdu = useUrdu
                requestCameraAndLaunchOcr()
            }
        }

        @JavascriptInterface
        fun pickGalleryOcr(lang: String?) = pickGalleryOcr("answer_ocr", lang)

        @JavascriptInterface
        fun pickGalleryOcr(callbackId: String?, lang: String?) {
            val safeCallback = callbackId.orEmpty().ifBlank { "answer_ocr" }
            val useUrdu = lang.orEmpty().trim().lowercase(Locale.US).startsWith("ur")
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                suppressExamFocusViolationForPicker = true
                pendingOcrCallbackId = safeCallback
                pendingOcrUseUrdu = useUrdu
                ocrGalleryPickerLauncher.launch("image/*")
            }
        }

        @JavascriptInterface
        fun captureScreenAreaOcr(leftRatio: Float, topRatio: Float, widthRatio: Float, heightRatio: Float) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Scan selected screen area") {
                    captureCroppedScreenAreaAndRunOcr(leftRatio, topRatio, widthRatio, heightRatio)
                }
            }
        }

        @JavascriptInterface
        fun startVoiceDictation(langCode: String?) = startVoiceDictation("voice_subj", langCode)

        @JavascriptInterface
        fun startVoiceDictation(callbackId: String?, langCode: String?) {
            val safeCb = callbackId.orEmpty().ifBlank { "voice_subj" }
            val safeLang = langCode.orEmpty().ifBlank { "hi-IN" }
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    startNativeVoiceDictation(safeCb, safeLang)
                }
            }
        }

        @JavascriptInterface
        fun stopVoiceDictation() {
            runOnUiThread { if (!isFinishing && !isDestroyed) stopNativeVoiceDictation(notifyJs = true) }
        }

        @JavascriptInterface
        fun fetchOfficialBsebNotices(): String = bridgeFetchOfficialBsebNotices()

        @JavascriptInterface
        fun toggleFloatingAiTutor() = toggleFloatingAiTutor("")

        @JavascriptInterface
        fun toggleFloatingAiTutor(initialText: String?) {
            val raw = initialText.orEmpty().trim()
            val normalizedText = if (raw.equals("toggle", ignoreCase = true) || raw.equals("open", ignoreCase = true)) "" else raw
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Toggle Floating AI Explainer") { handleToggleFloatingAiTutor(normalizedText) }
            }
        }

        @JavascriptInterface
        fun getOfflineAiModelStatus(): String = try {
            OfflineAiTutorEngine.getStatusJson(this@MainActivity)
        } catch (_: Exception) {
            """{"state":"RULE_BASED_ACTIVE","statusLabel":"Ready · Rule-Based Active","progress":0}"""
        }

        @JavascriptInterface
        fun getAiModelStatus(): String = getOfflineAiModelStatus()

        @JavascriptInterface
        fun getAiModelTier(): String = AppPreferences.getAiModelTier(this@MainActivity)

        @JavascriptInterface
        fun generateAiResponse(prompt: String?, contextJson: String?): String =
            bridgeGenerateAiResponse(prompt, contextJson)

        @JavascriptInterface
        fun explainInAasanBhasha(inputText: String?, requestId: String?) =
            explainInAasanBhasha(inputText, "", requestId)

        @JavascriptInterface
        fun explainInAasanBhasha(inputText: String?, mediumCode: String?, requestId: String?) =
            bridgeExplainInAasanBhasha(inputText, mediumCode, requestId)

        private fun uninstallGuardPrefs(): android.content.SharedPreferences {
            val masterKey = androidx.security.crypto.MasterKey.Builder(this@MainActivity)
                .setKeyScheme(androidx.security.crypto.MasterKey.KeyScheme.AES256_GCM)
                .build()
            return androidx.security.crypto.EncryptedSharedPreferences.create(
                this@MainActivity,
                "abhyasos_uninstall_guard",
                masterKey,
                androidx.security.crypto.EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                androidx.security.crypto.EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }

        private fun uninstallSha256Hex(text: String): String {
            val digest = java.security.MessageDigest.getInstance("SHA-256")
                .digest(text.toByteArray(Charsets.UTF_8))
            return digest.joinToString("") { "%02x".format(it) }
        }

        private fun uninstallApprovalCodeFor(uid: String, date: java.util.Date): String {
            val fmt = java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US)
            fmt.timeZone = java.util.TimeZone.getTimeZone("UTC")
            val hex = uninstallSha256Hex("abhyasos-deviceadmin-v1:" + uid.trim() + ":" + fmt.format(date))
            val numeric = hex.substring(0, 8).toLong(16) % 1_000_000L
            return String.format(java.util.Locale.US, "%06d", numeric)
        }

        private fun uninstallAdminComponent() =
            android.content.ComponentName(this@MainActivity, AbhyasDeviceAdminReceiver::class.java)

        private fun uninstallDevicePolicyManager() =
            getSystemService(android.content.Context.DEVICE_POLICY_SERVICE)
                as android.app.admin.DevicePolicyManager

        @JavascriptInterface
        fun isUninstallProtectionActive(): Boolean {
            return try {
                uninstallDevicePolicyManager().isAdminActive(uninstallAdminComponent())
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun enableUninstallProtection(adminPinHash: String) {
            enableUninstallProtection(adminPinHash, "")
        }

        @JavascriptInterface
        fun enableUninstallProtection(adminPinHash: String, approvalUid: String) {
            try {
                uninstallGuardPrefs().edit()
                    .putString("admin_pin_hash", adminPinHash)
                    .putString("approval_uid", approvalUid)
                    .apply()
            } catch (_: Exception) {
                // Encrypted storage unavailable — still launch the admin consent flow.
            }
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                val intent = android.content.Intent(
                    android.app.admin.DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN
                )
                intent.putExtra(
                    android.app.admin.DevicePolicyManager.EXTRA_DEVICE_ADMIN,
                    uninstallAdminComponent()
                )
                intent.putExtra(
                    android.app.admin.DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                    "AbhyasOS uninstall protection: app uninstall karne ke liye " +
                        "Admin/Parent Approval PIN ya Owner approval code lagega."
                )
                try {
                    startActivity(intent)
                } catch (_: Exception) {
                    // Consent screen unavailable on this device build.
                }
            }
        }

        @JavascriptInterface
        fun requestAdminUninstallApproval(enteredPinOrToken: String): Boolean {
            val dpm = uninstallDevicePolicyManager()
            val component = uninstallAdminComponent()
            val active = try {
                dpm.isAdminActive(component)
            } catch (_: Exception) {
                false
            }
            if (!active) return true
            val entered = enteredPinOrToken.trim()
            if (entered.isEmpty()) return false

            val prefs = try {
                uninstallGuardPrefs()
            } catch (_: Exception) {
                return false
            }
            val storedHash = prefs.getString("admin_pin_hash", "") ?: ""
            val enteredHash = uninstallSha256Hex("pin:abhyasos-deviceadmin-v1:" + entered)
            val pinOk = storedHash.isNotBlank() && java.security.MessageDigest.isEqual(
                storedHash.toByteArray(Charsets.UTF_8),
                enteredHash.toByteArray(Charsets.UTF_8)
            )

            var codeOk = false
            val uid = prefs.getString("approval_uid", "") ?: ""
            if (uid.isNotBlank()) {
                val now = System.currentTimeMillis()
                for (dayOffset in listOf(0L, -86_400_000L)) {
                    if (entered == uninstallApprovalCodeFor(uid, java.util.Date(now + dayOffset))) {
                        codeOk = true
                    }
                }
            }
            if (!pinOk && !codeOk) return false
            return try {
                dpm.removeActiveAdmin(component)
                true
            } catch (_: Exception) {
                false
            }
        }

        private fun showUninstallReleasedNotification() {
            try {
                val notificationManager = getSystemService(android.content.Context.NOTIFICATION_SERVICE)
                    as android.app.NotificationManager
                val channelId = "abhyasos_security"
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                    notificationManager.createNotificationChannel(
                        android.app.NotificationChannel(
                            channelId,
                            "AbhyasOS Security",
                            android.app.NotificationManager.IMPORTANCE_HIGH
                        )
                    )
                }
                val notification = androidx.core.app.NotificationCompat.Builder(this@MainActivity, channelId)
                    .setSmallIcon(android.R.drawable.ic_dialog_info)
                    .setContentTitle("🎓 Uninstall Protection Removed")
                    .setContentText("Target completed / approved by Admin — you can now manage or uninstall AbhyasOS freely.")
                    .setStyle(
                        androidx.core.app.NotificationCompat.BigTextStyle().bigText(
                            "Target completed / approved by Admin — uninstall protection has been removed. " +
                                "You can now manage or uninstall the app freely."
                        )
                    )
                    .setPriority(androidx.core.app.NotificationCompat.PRIORITY_HIGH)
                    .setAutoCancel(true)
                    .build()
                notificationManager.notify(7301, notification)
            } catch (_: Exception) {
                // Notification permission may be denied — the in-app popup still shows.
            }
        }

        @JavascriptInterface
        fun releaseUninstallProtectionNatively() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                val dpm = uninstallDevicePolicyManager()
                val component = uninstallAdminComponent()
                val wasActive = try {
                    dpm.isAdminActive(component)
                } catch (_: Exception) {
                    false
                }
                if (wasActive) {
                    try {
                        dpm.removeActiveAdmin(component)
                    } catch (_: Exception) {
                        // Admin removal failed — popup still informs the student.
                    }
                }
                showUninstallReleasedNotification()
            }
        }

        @JavascriptInterface
        fun getDigitalWellbeingReport(): String {
            val shieldBlocked = buildSet {
                if (AppPreferences.isBlockInstaReelsEnabled(this@MainActivity)) {
                    add("com.instagram.android")
                }
                if (AppPreferences.isBlockYtShortsEnabled(this@MainActivity) ||
                    AppPreferences.isBlockYtEntertainmentEnabled(this@MainActivity)
                ) {
                    add("com.google.android.youtube")
                }
            }
            return DigitalWellbeingAnalyzer.buildReportJson(this@MainActivity, shieldBlocked)
        }

        @JavascriptInterface
        fun getNativeFocusReport(): String = getDigitalWellbeingReport()

        @JavascriptInterface
        fun getDeviceOemInfo(): String {
            val manufacturer = android.os.Build.MANUFACTURER ?: ""
            val brand = android.os.Build.BRAND ?: ""
            val model = android.os.Build.MODEL ?: ""
            val haystack = (manufacturer + " " + brand + " " + model).lowercase()
            val pm = packageManager
            fun storeInstalled(pkg: String): Boolean = try {
                pm.getPackageInfo(pkg, 0); true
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
            return org.json.JSONObject().apply {
                put("manufacturer", manufacturer)
                put("brand", brand)
                put("model", model)
                put("oemKey", oemKey)
                put("storeName", storeName)
                put("storePackage", storePackage)
                put("storeInstalled", storeInstalled(storePackage))
                put("deepLink", "market://details?id=com.abhyasos.prep")
            }.toString()
        }

        @JavascriptInterface
        fun openOemStoreUpdate(storePackage: String, storeDeepLink: String) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                val pkg = storePackage.trim()
                val link = storeDeepLink.trim()
                var opened = false
                if (pkg.isNotEmpty() && link.isNotEmpty()) {
                    try {
                        val intent = Intent(Intent.ACTION_VIEW, android.net.Uri.parse(link))
                        intent.setPackage(pkg)
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        startActivity(intent)
                        opened = true
                    } catch (_: Exception) {
                        opened = false
                    }
                }
                if (!opened && link.isNotEmpty()) {
                    try {
                        startActivity(
                            Intent(Intent.ACTION_VIEW, android.net.Uri.parse(link))
                                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        )
                    } catch (_: Exception) {
                        try {
                            startActivity(
                                Intent(
                                    Intent.ACTION_VIEW,
                                    android.net.Uri.parse("https://github.com/tanveer97082/AbhyasOs/releases")
                                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            )
                        } catch (_: Exception) {
                            // No handler available — GitHub OTA in-app remains the path.
                        }
                    }
                }
            }
        }

        @JavascriptInterface
        fun getPhoneFocusState(): String =
            DigitalWellbeingAnalyzer.buildPhoneFocusStateJson(this@MainActivity)

        @JavascriptInterface
        fun openPhoneFocusSettings() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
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
                        android.provider.Settings.ACTION_ZEN_MODE_PRIORITY_SETTINGS,
                        android.provider.Settings.ACTION_USAGE_ACCESS_SETTINGS,
                        android.provider.Settings.ACTION_SOUND_SETTINGS,
                        android.provider.Settings.ACTION_SETTINGS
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

        @JavascriptInterface
        fun speakText(text: String?, langCode: String?) =
            speakText(text, langCode, AppPreferences.getTtsSpeechRate(this@MainActivity))

        @JavascriptInterface
        fun speakText(text: String?, langCode: String?, rate: Float) =
            bridgeSpeakText(text, langCode, rate)

        @JavascriptInterface
        fun stopTts() = stopSpeaking()

        @JavascriptInterface
        fun stopSpeaking() {
            OfflineTtsManager.stop()
            broadcastJsEvent("if (window.onNativeTtsState) window.onNativeTtsState(false);")
        }

        @JavascriptInterface
        fun isSpeaking(): Boolean = OfflineTtsManager.isSpeaking()

        @JavascriptInterface
        fun isFloatingAiBubbleEnabled(): Boolean =
            AppPreferences.isFloatingAiBubbleEnabled(this@MainActivity) || FloatingAiTutorService.isRunning

        @JavascriptInterface
        fun setFloatingAiBubbleEnabled(enabled: Boolean) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeSetFloatingAiBubbleEnabled(enabled)
                }
            }
        }

        @JavascriptInterface
        fun getCustomFlashcardsJson(): String = AppPreferences.getCustomFlashcardsJson(this@MainActivity)

        @JavascriptInterface
        fun saveCustomFlashcardsJson(json: String?) {
            if (!json.isNullOrBlank() && json.length <= 2_000_000) {
                AppPreferences.saveCustomFlashcardsJson(this@MainActivity, json)
            }
        }

        @JavascriptInterface
        fun openNavigationDrawer() {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    runUiSafely("Open Navigation Drawer") { showNavigationDrawerDialog() }
                }
            }
        }

        @JavascriptInterface
        fun getStudentName(): String = AppPreferences.getStudentName(this@MainActivity)

        @JavascriptInterface
        fun isOnboardingDone(): Boolean = AppPreferences.isOnboardingDone(this@MainActivity)

        @JavascriptInterface
        fun getDailyTargetGoal(): Int = AppPreferences.getDailyTargetGoal(this@MainActivity)

        @JavascriptInterface
        fun setDailyTargetGoal(goal: Int) = AppPreferences.setDailyTargetGoal(this@MainActivity, goal)

        @JavascriptInterface
        fun updateTopBarTargetBadge(done: Int, total: Int) {
            val todayKey = java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
                timeZone = java.util.TimeZone.getTimeZone("Asia/Kolkata")
            }.format(java.util.Date())
            AppPreferences.setWidgetTargetDoneCount(this@MainActivity, todayKey, done)
            runOnUiThread { if (!isFinishing && !isDestroyed) refreshTopBarTargetBadge(done, total) }
        }

        @SuppressLint("SetTextI18n")
        @JavascriptInterface
        fun updateTopBarStreakBadge(days: Int) {
            runOnUiThread {
                if (!isFinishing && !isDestroyed) binding.topAppBar.btnTopBarStreak.text = "🔥 ${days.coerceAtLeast(1)}d"
            }
        }

        @SuppressLint("SetTextI18n")
        @JavascriptInterface
        fun updateTopBarXpBadge(totalXp: Int) {
            val cleanXp = totalXp.coerceAtLeast(0)
            runOnUiThread {
                if (!isFinishing && !isDestroyed) binding.topAppBar.btnTopBarXp.text = "⭐ $cleanXp XP"
            }
        }

        @JavascriptInterface
        fun getStudentAvatar(): String = AppPreferences.getStudentAvatar(this@MainActivity)

        @JavascriptInterface
        fun openStudentProfile() {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    runUiSafely("Open Student Profile") { showStudentProfileDialog() }
                }
            }
        }

        @JavascriptInterface
        fun getTargetBoardScore(): Int = AppPreferences.getTargetBoardScore(this@MainActivity)

        @JavascriptInterface
        fun getFocusShieldState(): String = getFocusShieldConfigJson()

        @JavascriptInterface
        fun getFocusShieldConfigJson(): String = AppPreferences.getFocusShieldConfigJson(this@MainActivity)

        @JavascriptInterface
        fun openFocusShieldSettings() = openFocusShieldAccessibilitySettings()

        @JavascriptInterface
        fun openFocusShieldAccessibilitySettings() {
            // Native-first Focus Shield: legacy name kept for JS compatibility,
            // but it now opens Android's built-in Focus Mode / DND settings.
            openPhoneFocusSettings()
        }

        @JavascriptInterface
        fun setFocusTimerActive(active: Boolean) = AppPreferences.setFocusTimerActive(this@MainActivity, active)

        @JavascriptInterface
        fun getInstalledOtaVersion(): String = getOtaReleaseInfoJson()

        @JavascriptInterface
        fun getOtaReleaseInfoJson(): String = JSONObject().apply {
            put("appVersion", InstalledAppVersion.versionName(this@MainActivity))
            put("otaBundleVersion", OtaBundleManager.getInstalledBundleVersion(this@MainActivity))
            put("otaLastSyncedMs", AppPreferences.getOtaLastSyncedMs(this@MainActivity))
        }.toString()

        @JavascriptInterface
        fun getUpdateRouterConfigJson(): String =
            AppPreferences.getUpdateRouterJson(this@MainActivity).ifBlank { "{}" }

        @JavascriptInterface
        fun getAppVersionInfo(): String = bridgeGetAppVersionInfo()

        @JavascriptInterface
        fun getStudentIdentityJson(): String = FirebaseCommunityStore.getStudentIdentityJson(this@MainActivity)

        @JavascriptInterface
        fun fetchLeaderboard(callbackId: String?, scope: String?, district: String?, eventId: String?) =
            bridgeFetchLeaderboard(callbackId, scope, district, eventId)

        @JavascriptInterface
        fun fetchLiveCommunityState(callbackId: String?) = bridgeFetchLiveCommunityState(callbackId)

        @JavascriptInterface
        fun getGoogleAuthStateJson(): String = bridgeGetGoogleAuthState()

        @JavascriptInterface
        fun getFirebaseIdToken(): String {
            val cached = EncryptedAuthPrefs.getString(this@MainActivity, AppPreferences.KEY_GOOGLE_ID_TOKEN)
            val expiryMs = EncryptedAuthPrefs.getLong(this@MainActivity, AppPreferences.KEY_GOOGLE_EXPIRY_MS)
            if (cached.isNotBlank() && expiryMs > System.currentTimeMillis() + 60_000L) {
                return cached
            }
            return runCatching {
                kotlinx.coroutines.runBlocking(kotlinx.coroutines.Dispatchers.IO) {
                    kotlinx.coroutines.withTimeoutOrNull(4_000L) {
                        GoogleSignInManager.ensureFreshIdToken(this@MainActivity)
                    }.orEmpty()
                }
            }.getOrDefault(cached)
        }

        @JavascriptInterface
        fun getQuestionOverridesJson(): String =
            com.bseb.revisionnotes.AdminPanelManager.getLocalQuestionOverridesJson(this@MainActivity)

        // ---- Cloud account + vault commands shared by every portal WebView ----
        // exam_portal.js is one shared bundle loaded by the Dashboard, Revision and
        // Tests WebViews (same ?mode= parameter, different host view). Sign-in,
        // account linking and progress sync must therefore live on the common
        // StudyPortalBridge, otherwise the tests/revision portals silently lose
        // these features (their buttons feature-detect the bridge method).
        @JavascriptInterface
        fun requestGoogleSignIn() {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeRequestGoogleSignIn()
                }
            }
        }

        @JavascriptInterface
        fun requestGoogleSignOut() {
            confirmSensitiveBridgeAction(
                webView = hostWebView,
                requiredTabId = null,
                title = "Sign Out",
                message = "Sign out of your AbhyasOS cloud account on this device?",
                positiveLabel = "Sign Out"
            ) {
                bridgeRequestGoogleSignOut()
            }
        }

        @JavascriptInterface
        fun requestEmailPasswordSignIn(email: String?, password: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeRequestEmailPasswordSignIn(email, password)
                }
            }
        }

        @JavascriptInterface
        fun requestEmailPasswordSignUp(email: String?, password: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeRequestEmailPasswordSignUp(email, password)
                }
            }
        }

        @JavascriptInterface
        fun requestPhoneSendCode(phone: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeRequestPhoneSendCode(phone)
                }
            }
        }

        @JavascriptInterface
        fun requestPhoneVerifyCode(code: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeRequestPhoneVerifyCode(code)
                }
            }
        }

        @JavascriptInterface
        fun requestEmailLinkSignIn(email: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeRequestEmailLinkSignIn(email)
                }
            }
        }

        @JavascriptInterface
        fun sendPasswordResetEmail(email: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeSendPasswordResetEmail(email)
                }
            }
        }

        @JavascriptInterface
        fun linkEmailPassword(email: String?, password: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeLinkEmailPassword(email, password)
                }
            }
        }

        @JavascriptInterface
        fun updatePassword(newPassword: String?) {
            confirmSensitiveBridgeAction(
                webView = hostWebView,
                requiredTabId = null,
                title = "Update Password",
                message = "Change the password for your signed-in account?",
                positiveLabel = "Update",
                onCancelled = {
                    val payload = GoogleSignInManager.authStateJson(this@MainActivity)
                    broadcastJsEvent(
                        "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
                    )
                }
            ) {
                bridgeUpdatePassword(newPassword)
            }
        }

        @JavascriptInterface
        fun sendPhoneLinkCode(phone: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeSendPhoneLinkCode(phone)
                }
            }
        }

        @JavascriptInterface
        fun verifyPhoneLinkCode(code: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeVerifyPhoneLinkCode(code)
                }
            }
        }

        @JavascriptInterface
        fun unlinkProvider(providerId: String?) {
            val safeProvider = providerId.orEmpty().trim().ifBlank { "provider" }
            confirmSensitiveBridgeAction(
                webView = hostWebView,
                requiredTabId = null,
                title = "Unlink Sign-In Method",
                message = "Remove $safeProvider from your linked sign-in methods?",
                positiveLabel = "Unlink",
                onCancelled = {
                    val payload = GoogleSignInManager.authStateJson(this@MainActivity)
                    broadcastJsEvent(
                        "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
                    )
                }
            ) {
                bridgeUnlinkProvider(providerId)
            }
        }

        @JavascriptInterface
        fun syncCloudVault(localPayloadJson: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeSyncCloudVault(localPayloadJson)
                }
            }
        }

        @JavascriptInterface
        fun syncCompletedTestsCount(count: Int) {
            cachedCompletedTestsCount = count.coerceAtLeast(0)
        }

        @JavascriptInterface
        fun syncWidgetTargetProgress(doneCount: Int) {
            val todayKey = java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
                timeZone = java.util.TimeZone.getTimeZone("Asia/Kolkata")
            }.format(java.util.Date())
            AppPreferences.setWidgetTargetDoneCount(this@MainActivity, todayKey, doneCount)
        }

        @JavascriptInterface
        fun submitUninstallRequest(reason: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeSubmitUninstallRequest(reason)
                }
            }
        }

        @JavascriptInterface
        fun fetchOwnUninstallLockJson() {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeFetchOwnUninstallLock()
                }
            }
        }

        @JavascriptInterface
        fun fetchAppConfigJson(docId: String?, callbackId: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeFetchAppConfig(docId, callbackId)
                }
            }
        }
    }


    open inner class TestsPortalBridge(hostWebView: WebView) : StudyPortalBridge(hostWebView) {
        @JavascriptInterface
        fun returnToDashboardFromDirectTest() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Return to Dashboard") {
                    isDirectExamFromDashboard = false
                    switchTab(R.id.nav_dashboard)
                }
            }
        }

        @JavascriptInterface
        fun setExamMode(active: Boolean) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) applyExamModeUi(active)
            }
        }

        @JavascriptInterface
        fun enterExamLockMode() = enterExamLockMode(true, true)

        @JavascriptInterface
        fun enterExamLockMode(enablePinning: Boolean) = enterExamLockMode(enablePinning, true)

        @JavascriptInterface
        fun enterExamLockMode(enableScreenPinning: Boolean, enableDnd: Boolean) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) enterNativeExamLockMode(enableScreenPinning, enableDnd)
            }
        }

        @JavascriptInterface
        fun exitExamLockMode() {
            runOnUiThread { if (!isFinishing && !isDestroyed) exitNativeExamLockMode() }
        }

        @JavascriptInterface
        fun getExamEnvironmentStatus(): String = buildExamEnvironmentStatusJson()

        @JavascriptInterface
        fun getDeviceProtectionStatus(): String = buildExamEnvironmentStatusJson()

        @JavascriptInterface
        fun openInternetPanel() = openInternetConnectivityPanel()

        @JavascriptInterface
        fun openInternetConnectivityPanel() {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeOpenInternetConnectivityPanel()
                }
            }
        }

        @JavascriptInterface
        fun openAirplaneModeSettings() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                suppressExamFocusViolationForPicker = true
                runCatching { startActivity(Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS)) }
                    .onFailure { runCatching { startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS)) } }
            }
        }

        @JavascriptInterface
        fun openDndPermissionSettings() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                suppressExamFocusViolationForPicker = true
                runCatching { startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)) }
            }
        }

        @JavascriptInterface
        fun toggleDndMode() {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeToggleDndMode()
                }
            }
        }

        @JavascriptInterface
        fun enableDndNow() {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeEnableDndNow()
                }
            }
        }

        @JavascriptInterface
        fun openTestHistoryHub() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                pendingOpenTestHistoryHub = true
                switchTab(R.id.nav_tests)
                if (testsWebViewReady) {
                    pendingOpenTestHistoryHub = false
                    binding.testsWebView.evaluateJavascript(
                        "if (typeof window.openTestHistoryHub === 'function') window.openTestHistoryHub();",
                        null
                    )
                }
            }
        }

        @JavascriptInterface
        fun evaluateSubjectiveAnswer(
            callbackId: String?,
            questionText: String?,
            studentAnswer: String?,
            modelPointsJson: String?,
            maxMarks: Int
        ) = bridgeEvaluateSubjectiveAnswer(callbackId, questionText, studentAnswer, modelPointsJson, maxMarks)

        @JavascriptInterface
        fun submitLeaderboardResult(resultJson: String?) = bridgeSubmitLeaderboardResult(resultJson)

        @JavascriptInterface
        fun publishSectionLiveTest(payloadJson: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgePublishSectionLiveTest(payloadJson)
                }
            }
        }
    }


    inner class WebAppBridge(hostWebView: WebView) : TestsPortalBridge(hostWebView) {
        @JavascriptInterface
        fun setStudyMedium(mediumCode: String) = bridgeSetStudyMedium(mediumCode)

        @JavascriptInterface
        fun setActiveLanguageSubject(langCode: String) = bridgeSetActiveLanguageSubject(langCode)

        @JavascriptInterface
        fun shareInstalledApk() {
            confirmSensitiveBridgeAction(
                webView = hostWebView,
                requiredTabId = R.id.nav_dashboard,
                title = "Share App APK",
                message = "Prepare and share the installed AbhyasOS APK using Android's share sheet?",
                positiveLabel = "Share APK"
            ) {
                runUiSafely("Share App APK") { shareInstalledApkFromMain() }
            }
        }

        @JavascriptInterface
        fun launchTestFromDashboard(configJson: String) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) {
                    bridgeLaunchTestFromDashboard(configJson)
                }
            }
        }

        @JavascriptInterface
        fun downloadOfficialEbook(ebookId: String, url: String) = downloadOfficialEbook(ebookId, url, ebookId)

        @JavascriptInterface
        fun downloadOfficialEbook(ebookId: String, url: String, title: String) {
            val cleanId = ebookId.trim()
            if (cleanId.isBlank() || cleanId.contains("..") || cleanId.contains("/") || cleanId.contains("\\") || url.isBlank()) return
            if (!isOfficialEbookUrlAllowed(url.trim())) return
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) {
                    enqueueOfficialEbookDownload(cleanId, url.trim(), title.take(120))
                }
            }
        }

        @JavascriptInterface
        fun isEbookDownloaded(ebookId: String?): Boolean {
            val safeId = ebookId.orEmpty().trim()
            if (safeId.isBlank() || safeId.contains("..") || safeId.contains("/") || safeId.contains("\\")) return false
            return isOfficialEbookDownloaded(safeId)
        }

        @JavascriptInterface
        fun openDownloadedEbook(ebookId: String?): Boolean {
            val safeId = ebookId.orEmpty().trim()
            if (safeId.isBlank() || safeId.contains("..") || safeId.contains("/") || safeId.contains("\\")) return false
            return openOfficialEbookPdf(safeId)
        }

        @JavascriptInterface
        fun openEbookPdfSession(ebookId: String?): String =
            openActivePdfRendererSessionJson(ebookId?.trim().orEmpty())

        @JavascriptInterface
        fun renderEbookPdfPage(ebookId: String?, pageIndex: Int, scale: Double): String =
            renderActivePdfPageJson(ebookId?.trim().orEmpty(), pageIndex, scale)

        @JavascriptInterface
        fun renderEbookPdfPage(ebookId: String?, pageIndex: Int, scale: Double, nightMode: Boolean): String =
            renderActivePdfPageJson(ebookId?.trim().orEmpty(), pageIndex, scale, nightMode)

        @JavascriptInterface
        fun closeEbookPdfSession(): Boolean {
            closeActivePdfRendererSession()
            return true
        }

        @JavascriptInterface
        fun getPendingNativeCrashJson(): String = AppPreferences.getPendingNativeCrashJson(this@MainActivity)

        @JavascriptInterface
        fun clearPendingNativeCrash(): Boolean {
            CrashLog.clear(this@MainActivity)
            return true
        }

        @JavascriptInterface
        fun applyOtaUpdate() {
            val cancelledPayload = JSONObject()
                .put("status", "CANCELLED")
                .put("message", "Content update cancelled.")
                .toString()
            confirmSensitiveBridgeAction(
                webView = hostWebView,
                requiredTabId = R.id.nav_dashboard,
                title = "Apply Content Update",
                message = "Check for and apply verified offline study content updates now?",
                positiveLabel = "Update Now",
                onCancelled = {
                    broadcastJsEvent("if (window.onNativeOtaResult) window.onNativeOtaResult(${JSONObject.quote(cancelledPayload)});")
                    dispatchNativeBridgeEvent("OTA_UPDATE_RESULT", cancelledPayload)
                }
            ) {
                bridgeApplyOtaUpdate()
            }
        }

        @JavascriptInterface
        fun downloadAiModel(variant: String?) {
            val cleanVariant = variant.orEmpty().trim().lowercase(Locale.US)
            if (cleanVariant == "pause" || cleanVariant == "remove" || cleanVariant == "status") {
                downloadOfflineAiModel(cleanVariant, AppPreferences.getAiModelTier(this@MainActivity))
            } else {
                val tier = if (cleanVariant.isBlank()) AppPreferences.getAiModelTier(this@MainActivity) else cleanVariant
                downloadOfflineAiModel("download", tier)
            }
        }

        @JavascriptInterface
        fun downloadOfflineAiModel() = downloadOfflineAiModel("download", AppPreferences.getAiModelTier(this@MainActivity))

        @JavascriptInterface
        fun downloadOfflineAiModel(action: String?) = downloadOfflineAiModel(action, AppPreferences.getAiModelTier(this@MainActivity))

        @JavascriptInterface
        fun downloadOfflineAiModel(action: String?, tierId: String?) {
            val cmd = action.orEmpty().trim().lowercase(Locale.US)
            if (cmd == "remove") {
                confirmSensitiveBridgeAction(
                    webView = hostWebView,
                    requiredTabId = R.id.nav_dashboard,
                    title = "Remove Offline AI Model",
                    message = "Delete downloaded offline AI model weights from this device?",
                    positiveLabel = "Remove",
                    onCancelled = { pushAiModelStatusToWebViews() }
                ) {
                    bridgeDownloadOfflineAiModel(action, tierId)
                }
            } else {
                runOnUiThread {
                    if (isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) {
                        bridgeDownloadOfflineAiModel(action, tierId)
                    }
                }
            }
        }

        @JavascriptInterface
        fun setAiModelTier(tier: String?) {
            OfflineAiTutorEngine.setSelectedTier(this@MainActivity, AiModelTier.fromId(tier))
            pushAiModelStatusToWebViews()
        }

        @JavascriptInterface
        fun setStudentName(name: String?) {
            AppPreferences.setStudentName(this@MainActivity, name?.trim().orEmpty().take(36))
            runOnUiThread { if (!isFinishing && !isDestroyed) applyMediumLocalizationToChrome() }
        }

        @JavascriptInterface
        fun setOnboardingDone(done: Boolean) = AppPreferences.setOnboardingDone(this@MainActivity, done)

        @JavascriptInterface
        fun setStudentAvatar(avatarId: String?) = AppPreferences.setStudentAvatar(this@MainActivity, avatarId ?: "scholar")

        @JavascriptInterface
        fun setTargetBoardScore(score: Int) = AppPreferences.setTargetBoardScore(this@MainActivity, score)

        @JavascriptInterface
        fun pinCountdownWidget(): String = pinExamCountdownWidget()

        @JavascriptInterface
        fun pinExamCountdownWidget(): String =
            if (ExamCountdownWidgetProvider.requestPinWidget(this@MainActivity)) "pinned" else "fallback"

        @JavascriptInterface
        fun syncCountdownWidget(payloadJson: String?) = bridgeSyncCountdownWidget(payloadJson)

        @JavascriptInterface
        fun setFocusShieldConfig(
            enabled: Boolean,
            blockInsta: Boolean,
            blockYt: Boolean,
            autoTimer: Boolean
        ): String {
            AppPreferences.setFocusShieldEnabled(this@MainActivity, enabled)
            AppPreferences.setBlockInstaReelsEnabled(this@MainActivity, blockInsta)
            AppPreferences.setBlockYtShortsEnabled(this@MainActivity, blockYt)
            AppPreferences.setFocusShieldAutoTimerEnabled(this@MainActivity, autoTimer)
            return AppPreferences.getFocusShieldConfigJson(this@MainActivity)
        }

        @JavascriptInterface
        fun setFocusShieldConfig(configJson: String?) = bridgeSetFocusShieldConfigJson(configJson)

        @JavascriptInterface
        fun setFocusShieldBlockYtEntertainment(enabled: Boolean): String {
            AppPreferences.setBlockYtEntertainmentEnabled(this@MainActivity, enabled)
            return AppPreferences.getFocusShieldConfigJson(this@MainActivity)
        }

        @JavascriptInterface
        fun setFocusShieldPin(rawPin: String?): Boolean = AppPreferences.setFocusShieldPin(this@MainActivity, rawPin)

        @JavascriptInterface
        fun hasFocusShieldPin(): Boolean = AppPreferences.hasFocusShieldPin(this@MainActivity)

        @JavascriptInterface
        fun applyOnboardingWizardJson(payloadJson: String?) {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) {
                    bridgeApplyOnboardingWizardJson(payloadJson)
                }
            }
        }

        @JavascriptInterface
        fun setStudentIdentity(name: String?, district: String?) = bridgeSetStudentIdentity(name, district)

        @JavascriptInterface
        fun closeActiveLiveTest() {
            confirmSensitiveBridgeAction(
                webView = hostWebView,
                requiredTabId = R.id.nav_dashboard,
                title = "Close Live Test",
                message = "Close the active live test on the community board?",
                positiveLabel = "Close Test"
            ) {
                bridgeCloseActiveLiveTest()
            }
        }

        @JavascriptInterface
        fun getCachedCloudVaultJson(): String =
            com.bseb.revisionnotes.CloudVaultSyncManager.getCachedSnapshotJson(this@MainActivity)

        private fun runVerifiedAdminAction(
            confirmTitle: String,
            confirmMessage: String,
            positiveLabel: String,
            onCancelled: (() -> Unit)? = null,
            action: () -> Unit
        ) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) {
                    onCancelled?.invoke()
                    return@runOnUiThread
                }
                if (!GoogleSignInManager.isAdmin(this@MainActivity)) {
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
                    if (GoogleSignInManager.isAdmin(this@MainActivity)) {
                        action()
                    } else {
                        showActionError("Admin access denied.")
                        onCancelled?.invoke()
                    }
                }
            }
        }

        @JavascriptInterface
        fun adminFetchDashboard() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminFetchDashboard()
            }
        }

        @JavascriptInterface
        fun adminInspectStudent(uid: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminInspectStudent(uid)
            }
        }

        @JavascriptInterface
        fun adminUpdateUserRole(uid: String?, role: String?) {
            val safeRole = role.orEmpty().trim().lowercase(Locale.US).ifBlank { "unknown" }
            runVerifiedAdminAction(
                confirmTitle = "Confirm Role Change",
                confirmMessage = "Update this user's role to \"$safeRole\"?",
                positiveLabel = "Update Role"
            ) {
                bridgeAdminUpdateUserRole(uid, role)
            }
        }

        @JavascriptInterface
        fun adminUpdateCrashStatus(reportId: String?, status: String?) {
            val safeStatus = status.orEmpty().trim().ifBlank { "resolved" }
            runVerifiedAdminAction(
                confirmTitle = "Update Crash Report",
                confirmMessage = "Mark crash report status as \"$safeStatus\"?",
                positiveLabel = "Confirm"
            ) {
                bridgeAdminUpdateCrashStatus(reportId, status)
            }
        }

        @JavascriptInterface
        fun adminEndLiveTest(testId: String?) {
            runVerifiedAdminAction(
                confirmTitle = "End Live Test",
                confirmMessage = "End this active live test for all students?",
                positiveLabel = "End Test"
            ) {
                bridgeAdminEndLiveTest(testId)
            }
        }

        @JavascriptInterface
        fun adminPublishLiveTest(payloadJson: String?) {
            runVerifiedAdminAction(
                confirmTitle = "Publish Live Test",
                confirmMessage = "Publish this live test to all students?",
                positiveLabel = "Publish"
            ) {
                bridgeAdminPublishLiveTest(payloadJson)
            }
        }

        @JavascriptInterface
        fun adminPublishBroadcast(payloadJson: String?) {
            val active = runCatching { JSONObject(payloadJson.orEmpty()).optBoolean("active", true) }.getOrDefault(true)
            runVerifiedAdminAction(
                confirmTitle = if (active) "Send Broadcast Notice" else "Clear Broadcast Notice",
                confirmMessage = if (active) {
                    "Send this admin broadcast notice to all users?"
                } else {
                    "Clear the active broadcast notice for all users?"
                },
                positiveLabel = if (active) "Broadcast" else "Clear"
            ) {
                bridgeAdminPublishBroadcast(payloadJson)
            }
        }

        @JavascriptInterface
        fun adminSaveQuestionOverride(payloadJson: String?) {
            runVerifiedAdminAction(
                confirmTitle = "Save Question Override",
                confirmMessage = "Publish this question override to all students?",
                positiveLabel = "Save"
            ) {
                bridgeAdminSaveQuestionOverride(payloadJson)
            }
        }

        @JavascriptInterface
        fun adminListCollection(collectionName: String?, callbackId: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminListCollection(collectionName, callbackId)
            }
        }

        @JavascriptInterface
        fun adminUpsertDoc(relDocPath: String?, payloadJson: String?, callbackId: String?) {
            val safePath = relDocPath.orEmpty().trim().take(160)
            val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_write" }
            runVerifiedAdminAction(
                confirmTitle = "Save Cloud Config / Document",
                confirmMessage = "Apply this admin update to \"$safePath\"?",
                positiveLabel = "Save",
                onCancelled = {
                    val cancelledJson = JSONObject()
                        .put("ok", false)
                        .put("path", safePath)
                        .put("cancelled", true)
                        .put("error", "Action cancelled or denied.")
                        .toString()
                    broadcastJsEvent(
                        "if (window.onNativeAdminWriteResult) window.onNativeAdminWriteResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(safePath)}, ${JSONObject.quote(cancelledJson)});"
                    )
                }
            ) {
                bridgeAdminUpsertDoc(relDocPath, payloadJson, callbackId)
            }
        }

        @JavascriptInterface
        fun adminResolveUninstallRequest(uid: String?, approve: Boolean, callbackId: String?) {
            val safeUid = uid.orEmpty().trim().take(128)
            val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_uninstall" }
            val relPath = "uninstall_requests/$safeUid"
            runVerifiedAdminAction(
                confirmTitle = if (approve) "Approve Uninstall Request" else "Reject Uninstall Request",
                confirmMessage = if (approve) {
                    "Approve uninstall protection release for student \"$safeUid\"?"
                } else {
                    "Reject uninstall protection release for student \"$safeUid\"?"
                },
                positiveLabel = if (approve) "Approve" else "Reject",
                onCancelled = {
                    val cancelledJson = JSONObject()
                        .put("ok", false)
                        .put("uid", safeUid)
                        .put("cancelled", true)
                        .put("error", "Action cancelled or denied.")
                        .toString()
                    broadcastJsEvent(
                        "if (window.onNativeAdminWriteResult) window.onNativeAdminWriteResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(relPath)}, ${JSONObject.quote(cancelledJson)});"
                    )
                }
            ) {
                bridgeAdminResolveUninstallRequest(uid, approve, callbackId)
            }
        }

        @JavascriptInterface
        fun adminFetchCustomRoles(callbackId: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminFetchCustomRoles(callbackId)
            }
        }
    }


    companion object {
        const val ACTION_TRIGGER_TUTOR_OCR = "com.bseb.revisionnotes.action.TRIGGER_TUTOR_OCR"
        const val ACTION_SELECT_SCREEN_AREA = "com.bseb.revisionnotes.action.SELECT_SCREEN_AREA"
        private const val KEY_RENDERER_RECOVERY_ATTEMPTS = "renderer_recovery_attempts"
        internal const val MAX_DIAGRAM_IMAGE_BYTES = 8 * 1024 * 1024
    }
}
