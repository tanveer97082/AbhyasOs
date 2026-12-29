package com.abhyasos.prep

import android.app.Dialog
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.pdf.PdfRenderer
import android.content.ComponentCallbacks2
import android.net.Uri
import android.os.Bundle
import com.google.firebase.appcheck.FirebaseAppCheck
import android.os.ParcelFileDescriptor
import android.provider.Settings
import android.speech.SpeechRecognizer
import android.util.Log
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebViewAssetLoader
import com.abhyasos.prep.BuildConfig
import com.abhyasos.prep.databinding.ActivityMainBinding
import com.abhyasos.prep.databinding.DialogPrintStudioBinding
import com.abhyasos.prep.theme.NativeThemePalette
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.bottomsheet.BottomSheetDialog
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Locale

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
    internal val notesUnitBodyCache: MutableMap<String, android.widget.LinearLayout> = HashMap()
    internal var notesUnitBodyCacheSubjectId: String? = null
    internal var notesBrowserDebugViewBuildCount: Int = 0
    internal var activeCompletionPopView: View? = null
    internal var notesLevel: NotesLevel = NotesLevel.SUBJECTS
    internal var notesMode: NotesMode = NotesMode.A4_NOTES
    internal var activeEbookSubjectId: String? = null
    internal var officialEbooksCatalogJson: JSONObject? = null
    internal var cachedNoticesJson: JSONArray? = null
    internal var lastStatusBarTopInset: Int = 0
    internal var lastSystemBottomInset: Int = 0
    internal var lastSystemLeftInset: Int = 0
    internal var lastSystemRightInset: Int = 0
    internal var lastImeBottomInset: Int = 0
    internal var backPressedCallback: OnBackPressedCallback? = null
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

    internal fun isBindingInitialized(): Boolean = ::binding.isInitialized

    internal fun isRepositoryInitialized(): Boolean = ::repository.isInitialized

    internal fun resolveNativeThemePalette(): NativeThemePalette =
        NativeThemePaletteResolver.resolve(this)

    internal val ebookDownloadReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            handleEbookDownloadComplete(intent)
        }
    }

    internal var activeTabId: Int = R.id.nav_dashboard
    internal var printState: PrintOptimizerState = PrintOptimizerState()
    internal var pendingDiagramSlotId: String? = null
    internal var pendingTestLaunchPayload: String? = null
    internal var pendingRevisionContext: Pair<String, Int>? = null
    internal var pendingOpenFormulaSheet: Boolean = false
    internal var pendingOpenFlashcardsInRevision: Boolean = false
    internal var pendingOpenSyllabusInDashboard: Boolean = false
    internal var pendingOpenAuthModalInDashboard: Boolean = false
    internal var pendingOpenLeaderboardInDashboard: Boolean = false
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
    internal val trustedWebViewUrls = java.util.concurrent.ConcurrentHashMap<Int, String>()
    internal val webViewAssetLoader: WebViewAssetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
    }

    internal var activeStudioBinding: DialogPrintStudioBinding? = null
    internal var activeStudioDialog: BottomSheetDialog? = null
    internal var dashboardWebView: WebView? = null
    internal var notesWebView: WebView? = null
    internal var revisionWebView: WebView? = null
    internal var testsWebView: WebView? = null
    internal var tempPrintWebView: WebView? = null
    internal var portalModalDialog: Dialog? = null
    internal var portalModalWebView: WebView? = null
    internal var pendingInstallApkFile: File? = null
    internal var pendingOcrPhotoUri: Uri? = null
    internal var pendingOcrCallbackId: String = ""
    internal var pendingOcrUseUrdu: Boolean = false
    internal var lastOcrImageDataUrl: String = ""
    internal var lastExamFocusLostMs: Long = 0L
    internal var pendingFloatingTutorText: String = ""
    internal var portalStudentChromeOverride: Boolean? = null
    internal var inAppTutorDialog: BottomSheetDialog? = null
    internal var inAppTutorInput: EditText? = null
    internal var inAppTutorOutput: TextView? = null
    internal var inAppTutorBadge: TextView? = null
    internal var navDrawerDialog: Dialog? = null
    internal var screenCropDialog: Dialog? = null
    @Volatile
    internal var isPreLoginGateActive: Boolean = false
    @Volatile
    internal var isPortalGuestMode: Boolean = false
    internal var autoOneTapAttemptedThisSession: Boolean = false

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

    internal val studentProfileLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        runUiSafely("Refresh student profile") {
            handleStudentProfileActivityResult(result.resultCode, result.data)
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
        if (intent.getBooleanExtra("open_notices_drawer", false)) {
            intent.removeExtra("open_notices_drawer")
            binding.root.post { showOfficialBsebNoticesDrawer() }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        rendererRecoveryAttempts = savedInstanceState?.getInt(KEY_RENDERER_RECOVERY_ATTEMPTS) ?: 0
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        SystemBarInsets.enableEdgeToEdgeForTheme(this)
        // Firebase App Check: install the build-type-specific provider factory via
        // AppCheckInstaller before any Firebase Auth/Firestore call in this
        // activity. Release builds use Play Integrity App Check via
        // AppCheckInstaller.install(FirebaseAppCheck.getInstance()) with
        // PlayIntegrityAppCheckProviderFactory; debug builds install
        // DebugAppCheckProviderFactory so debug tokens never ship in release
        // APKs. Enforcement stays configured per-service in Firebase Console.
        // Failures are swallowed so App Check setup never blocks app startup.
        runCatching {
            AppCheckInstaller.install(FirebaseAppCheck.getInstance())
        }
        CrashLog.install(this)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)
        SystemBarInsets.apply(
            window = window,
            root = binding.rootContainer,
            header = binding.topAppBar.root,
            bottomInsetView = binding.bottomNav,
            applyImeToBottomView = false
        ) { snapshot ->
            lastStatusBarTopInset = snapshot.top
            lastSystemBottomInset = snapshot.bottom
            lastSystemLeftInset = snapshot.left
            lastSystemRightInset = snapshot.right
            lastImeBottomInset = snapshot.imeBottom
            updateTopBarVisibility()
        }
        CrashLog.showPreviousCrashNotice(this)

        repository = NotesRepository(this)
        printState = AppPreferences.buildInitialPrintState(this).copy(realPhysicalScale = false)
        activeLanguageSubject = AppPreferences.getActiveLanguageSubject(this)
        appliedOtaBundleVersion = AppPreferences.getOtaBundleVersion(this)

        val signedInUser = GoogleSignInManager.currentUser(this)
        if (signedInUser != null && AppPreferences.isPortalGuestModeActive(this)) {
            AppPreferences.setPortalGuestModeActive(this, false)
        }
        isPortalGuestMode = signedInUser == null && AppPreferences.isPortalGuestModeActive(this)
        isPreLoginGateActive = !isPortalGuestMode && GoogleSignInManager.isConfigured() && signedInUser == null
        runUiSafely("Initialize WebView") { configureWebViews() }
        setupTopBar()
        setupNotesNavigationAndUtilities()
        setupBottomNavigation()
        setupBackHandler()
        registerEbookDownloadReceiver()
        refreshOfficialNoticesBadgeAsync()

        showNotesLevel(NotesLevel.SUBJECTS)
        switchTab(R.id.nav_dashboard)
        runUiSafely("Load dashboard portal") { loadDashboardPortal() }
        runUiSafely("Apply app theme") { applyLiveThemeToUi() }
        if (!isPreLoginGateActive && intent?.getBooleanExtra("open_notices_drawer", false) == true) {
            intent.removeExtra("open_notices_drawer")
            binding.root.post { showOfficialBsebNoticesDrawer() }
        }
        loadInitialStudyDataAsync(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putInt(KEY_RENDERER_RECOVERY_ATTEMPTS, rendererRecoveryAttempts)
        super.onSaveInstanceState(outState)
    }

    override fun onDestroy() {
        cleanupMainActivityResources()
        super.onDestroy()
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        handleActivityMemoryTrim(level)
    }

    override fun onLowMemory() {
        super.onLowMemory()
        handleActivityMemoryTrim(ComponentCallbacks2.TRIM_MEMORY_COMPLETE)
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
        listOfNotNull(dashboardWebView, notesWebView, revisionWebView, testsWebView).forEach { wv ->
            runCatching { wv.onPause() }
        }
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
        handleMainOnResume()
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 7402) {
            val granted = grantResults.firstOrNull() == android.content.pm.PackageManager.PERMISSION_GRANTED
            Log.d("MainActivity", "POST_NOTIFICATIONS permission granted=$granted")
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        runUiSafely("Refresh app theme") {
            SystemBarInsets.applyDisplayCutoutMode(window)
            if (isBindingInitialized()) {
                androidx.core.view.ViewCompat.requestApplyInsets(binding.rootContainer)
            }
            applyLiveThemeToUi()
        }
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
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            val cleanSlot = slotId.orEmpty().trim().take(80)
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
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
        fun reportWebError(message: String?, stackTrace: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            logRedactedWebError(message, stackTrace)
        }
    }


    open inner class StudyPortalBridge(protected val hostWebView: WebView) {
        protected fun isValidJsonStructure(raw: String, maxLen: Int, expectArray: Boolean? = null): Boolean {
            val s = raw.trim()
            if (s.isEmpty() || s.length > maxLen) return false
            return when (expectArray) {
                true -> runCatching { JSONArray(s) }.isSuccess
                false -> runCatching { JSONObject(s) }.isSuccess
                null -> (s.startsWith("{") && runCatching { JSONObject(s) }.isSuccess) ||
                    (s.startsWith("[") && runCatching { JSONArray(s) }.isSuccess)
            }
        }

        @JavascriptInterface
        fun isDarkThemeActive(): Boolean {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return false
            return AppPreferences.isDarkThemeActive(this@MainActivity)
        }

        @JavascriptInterface
        fun teamRoomUpsert(code: String?, payloadJson: String?, callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeTeamDocUpsert("exam_rooms", code, payloadJson, callbackId)
        }

        @JavascriptInterface
        fun teamRoomFetch(code: String?, callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeTeamRoomFetch(code, callbackId)
        }

        @JavascriptInterface
        fun teamDocUpsert(collectionName: String?, docId: String?, payloadJson: String?, callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeTeamDocUpsert(collectionName, docId, payloadJson, callbackId)
        }


        @JavascriptInterface
        fun getThemeMode(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return ""
            return AppPreferences.getResolvedThemeKey(this@MainActivity)
        }

        @JavascriptInterface
        fun setThemeMode(modeValue: String?): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return ""
            val chosen = AppThemeMode.fromPref(modeValue)
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
                if (AppPreferences.getThemeMode(this@MainActivity) != chosen) {
                    AppPreferences.setThemeMode(this@MainActivity, chosen)
                }
                applyLiveThemeToUi(pushToWebViews = true)
            }
            return chosen.prefValue
        }

        @JavascriptInterface
        fun syncAppTheme(themeId: String?, statusBarHex: String?, isLightTheme: Boolean): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return ""
            return bridgeSyncAppTheme(themeId, statusBarHex, isLightTheme)
        }

        @JavascriptInterface
        fun getCustomAccentHex(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return ""
            return AppPreferences.getCustomAccentHex(this@MainActivity)
        }

        @JavascriptInterface
        fun getEnabledSubjectsJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "[]"
            return AppPreferences.getEnabledSubjectsJson(this@MainActivity)
        }

        @JavascriptInterface
        fun getStudyMedium(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "hi"
            return AppPreferences.getStudyMedium(this@MainActivity).prefValue
        }

        @JavascriptInterface
        fun syncRoleChrome(effectiveRole: String?, demoStudentActive: Boolean) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            val cleanRole = effectiveRole?.trim()?.lowercase(Locale.US).orEmpty()
            val showStudent = demoStudentActive || cleanRole == "student" || cleanRole == "topper" || cleanRole.isBlank()
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
                if (portalStudentChromeOverride != showStudent) {
                    portalStudentChromeOverride = showStudent
                    if (!showStudent && activeTabId != R.id.nav_dashboard) {
                        switchTab(R.id.nav_dashboard)
                    } else {
                        updateTopBarVisibility()
                        applyMediumLocalizationToChrome()
                    }
                }
            }
        }

        @JavascriptInterface
        fun getActiveLanguageSubject(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "hindi"
            return AppPreferences.getActiveLanguageSubject(this@MainActivity).prefValue
        }

        @JavascriptInterface
        fun getQuickRevisionJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return AppPreferences.getQuickRevisionJson(this@MainActivity)
        }

        @JavascriptInterface
        fun saveQuickRevisionJson(json: String) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            if (isValidJsonStructure(json, 2_000_000, expectArray = null)) {
                AppPreferences.saveQuickRevisionJson(this@MainActivity, json)
            }
        }

        @JavascriptInterface
        fun getDefaultPracticeMode(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "timed"
            return AppPreferences.getDefaultPracticeMode(this@MainActivity)
        }

        @JavascriptInterface
        fun performOptionHapticFeedback() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            this@MainActivity.performOptionHapticFeedback()
        }

        @JavascriptInterface
        fun getSubjectsIndexJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "[]"
            return bridgeGetSubjectsIndexJson()
        }

        @JavascriptInterface
        fun getSubjectsIndexJsonAsync(callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeGetSubjectsIndexJsonAsync(hostWebView, callbackId)
        }

        @JavascriptInterface
        fun getSubjectJson(subjectId: String, chapterIdsJson: String): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return bridgeGetSubjectJson(subjectId.trim().take(48), chapterIdsJson.take(4_096))
        }

        @JavascriptInterface
        fun getSubjectJsonAsync(subjectId: String, chapterIdsJson: String, callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeGetSubjectJsonAsync(hostWebView, subjectId.trim().take(48), chapterIdsJson.take(4_096), callbackId)
        }

        @JavascriptInterface
        fun getModelPapersJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "[]"
            return bridgeGetModelPapersJson()
        }

        @JavascriptInterface
        fun getModelPapersJsonAsync(callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeGetModelPapersJsonAsync(hostWebView, callbackId)
        }

        @JavascriptInterface
        fun getModelPaperJson(paperId: String): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return bridgeGetModelPaperJson(paperId.trim().take(80))
        }

        @JavascriptInterface
        fun getModelPaperJsonAsync(paperId: String, callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeGetModelPaperJsonAsync(hostWebView, paperId.trim().take(80), callbackId)
        }

        @JavascriptInterface
        fun getPracticeBankJson(subjectId: String): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return bridgeGetPracticeBankJson(subjectId.trim().take(48))
        }

        @JavascriptInterface
        fun getPracticeBankJsonAsync(subjectId: String, callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeGetPracticeBankJsonAsync(hostWebView, subjectId.trim().take(48), callbackId)
        }

        @JavascriptInterface
        fun getTopicTaxonomyJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return bridgeGetTopicTaxonomyJson()
        }

        @JavascriptInterface
        fun getTopicTaxonomyJsonAsync(callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeGetTopicTaxonomyJsonAsync(hostWebView, callbackId)
        }

        @JavascriptInterface
        fun printCustomHtmlDocument(html: String, jobName: String) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    bridgePrintCustomHtmlDocument(html, jobName.take(80))
                }
            }
        }

        @JavascriptInterface
        fun reportWebError(message: String?, stackTrace: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            logRedactedWebError(message, stackTrace)
        }

        @JavascriptInterface
        fun getAnalyticsJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return AppPreferences.getAnalyticsJson(this@MainActivity)
        }

        @JavascriptInterface
        fun saveAnalyticsJson(json: String) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            if (!isValidJsonStructure(json, 2_000_000, expectArray = false)) return
            AppPreferences.saveAnalyticsJson(this@MainActivity, json)
            runOnUiThread {
                if (!isFinishing && !isDestroyed && dashboardWebViewReady) {
                    dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                }
            }
        }

        @JavascriptInterface
        fun getBookmarksJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "[]"
            return AppPreferences.getBookmarksJson(this@MainActivity)
        }

        @JavascriptInterface
        fun removeBookmark(subjectId: String, chapterId: Int) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            val cleanSubject = subjectId.trim().take(48)
            if (cleanSubject.isBlank() || chapterId <= 0) return
            AppPreferences.removeChapterBookmark(this@MainActivity, cleanSubject, chapterId)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                updateBookmarkButtonUi()
                if (dashboardWebViewReady) {
                    dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                }
            }
        }

        @JavascriptInterface
        fun getCompletedChaptersJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return AppPreferences.getCompletedChaptersJson(this@MainActivity)
        }

        @JavascriptInterface
        fun saveCompletedChaptersJson(json: String) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            if (!isValidJsonStructure(json, 500_000, expectArray = null)) return
            AppPreferences.saveCompletedChaptersJson(this@MainActivity, json)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                updateCompleteChapterButtonUi()
                if (notesLevel == NotesLevel.SUBJECTS) renderNotesSubjectsLanding()
                if (notesLevel == NotesLevel.UNITS) renderNotesUnitsBrowser()
                if (dashboardWebViewReady) {
                    dashboardWebView?.evaluateJavascript("if (window.refreshDashboard) window.refreshDashboard();", null)
                }
            }
        }

        @JavascriptInterface
        fun getSavedQuestionsJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "[]"
            return AppPreferences.getSavedQuestionsJson(this@MainActivity)
        }

        @JavascriptInterface
        fun saveSavedQuestionsJson(json: String) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            if (isValidJsonStructure(json, 2_000_000, expectArray = true)) {
                AppPreferences.saveSavedQuestionsJson(this@MainActivity, json)
            }
        }

        @JavascriptInterface
        fun openChapterNotes(subjectId: String, chapterId: Int) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            val cleanSub = subjectId.trim().take(48)
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
                activeScope = ExportScope.SINGLE
                loadSubject(cleanSub, initialChapterId = chapterId.coerceAtLeast(1), switchToNotes = true)
            }
        }

        @JavascriptInterface
        fun openRevisionTab(subjectId: String, chapterId: Int) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            val cleanSub = subjectId.trim().take(48)
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
                runUiSafely("Open Quick Revision") {
                    switchTab(R.id.nav_revision)
                    if (revisionWebViewReady) dispatchRevisionContextJs(cleanSub, chapterId.coerceAtLeast(1))
                    else pendingRevisionContext = cleanSub to chapterId.coerceAtLeast(1)
                }
            }
        }

        @JavascriptInterface
        fun openSettingsFromWeb() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
                runUiSafely("Open Settings") { openSettingsScreen() }
            }
        }

        @JavascriptInterface
        fun openSettings() = openSettingsFromWeb()

        @JavascriptInterface
        fun openNotices() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
                runUiSafely("Open Official Board Notices") { showOfficialBsebNoticesDrawer() }
            }
        }

        @JavascriptInterface
        fun getUnreadNoticesCount(): Int {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return 0
            return countUnreadOfficialNotices()
        }

        @JavascriptInterface
        fun exportPdfReport() = exportPdfReport("AbhyasOS_Report")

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
        fun captureScreenAreaOcr(leftRatio: Float, topRatio: Float, widthRatio: Float, heightRatio: Float) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView)) return@runOnUiThread
                runUiSafely("Scan selected screen area") {
                    captureCroppedScreenAreaAndRunOcr(leftRatio, topRatio, widthRatio, heightRatio)
                }
            }
        }

        @JavascriptInterface
        fun startVoiceDictation() = startVoiceDictation("voice_subj", "hi-IN")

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
        fun fetchOfficialBsebNotices(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "[]"
            return bridgeFetchOfficialBsebNotices()
        }

        @JavascriptInterface
        fun fetchOfficialBsebNoticesAsync(callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeFetchOfficialBsebNoticesAsync(callbackId)
        }

        @JavascriptInterface
        fun getOfflineAiModelStatus(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return try {
                OfflineAiTutorEngine.getStatusJson(this@MainActivity)
            } catch (_: Exception) {
                """{"state":"RULE_BASED_ACTIVE","statusLabel":"Ready · Rule-Based Active","progress":0}"""
            }
        }

        @JavascriptInterface
        fun getAiModelTier(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "lite"
            return AppPreferences.getAiModelTier(this@MainActivity)
        }

        @JavascriptInterface
        fun explainInAasanBhasha(inputText: String?, requestId: String?) =
            explainInAasanBhasha(inputText, "", requestId)

        @JavascriptInterface
        fun explainInAasanBhasha(inputText: String?, mediumCode: String?, requestId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeExplainInAasanBhasha(inputText, mediumCode, requestId)
        }

        @JavascriptInterface
        fun isUninstallProtectionActive(): Boolean = false

        @JavascriptInterface
        fun enableUninstallProtection(adminPinHash: String) {
            enableUninstallProtection(adminPinHash, "")
        }

        @JavascriptInterface
        fun enableUninstallProtection(adminPinHash: String, approvalUid: String) {
            bridgeEnableUninstallProtection(hostWebView, adminPinHash, approvalUid)
        }

        @JavascriptInterface
        fun requestAdminUninstallApproval(enteredPinOrToken: String): Boolean = true

        @JavascriptInterface
        fun releaseUninstallProtectionNatively() {
            bridgeReleaseUninstallProtection(hostWebView)
        }

        @JavascriptInterface
        fun getDigitalWellbeingReport(): String = bridgeGetDigitalWellbeingReport(hostWebView)

        @JavascriptInterface
        fun getNativeFocusReport(): String = getDigitalWellbeingReport()

        @JavascriptInterface
        fun getDeviceOemInfo(): String = bridgeGetDeviceOemInfo(hostWebView)

        @JavascriptInterface
        fun openOemStoreUpdate(storePackage: String, storeDeepLink: String) {
            bridgeOpenOemStoreUpdate(hostWebView, storePackage, storeDeepLink)
        }

        @JavascriptInterface
        fun getPhoneFocusState(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return try {
                DigitalWellbeingAnalyzer.buildPhoneFocusStateJson(this@MainActivity)
            } catch (_: Exception) {
                "{}"
            }
        }

        @JavascriptInterface
        fun openPhoneFocusSettings() {
            bridgeOpenPhoneFocusSettings(hostWebView)
        }

        @JavascriptInterface
        fun speakText(text: String?, langCode: String?) =
            speakText(text, langCode, AppPreferences.getTtsSpeechRate(this@MainActivity))

        @JavascriptInterface
        fun speakText(text: String?, langCode: String?, rate: Float) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeSpeakText(text, langCode, rate)
        }

        @JavascriptInterface
        fun stopSpeaking() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            OfflineTtsManager.stop()
            broadcastJsEvent("if (window.onNativeTtsState) window.onNativeTtsState(false);")
        }

        @JavascriptInterface
        fun isFloatingAiBubbleEnabled(): Boolean {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return false
            return AppPreferences.isFloatingAiBubbleEnabled(this@MainActivity) || FloatingAiTutorService.isRunning
        }

        @JavascriptInterface
        fun getCustomFlashcardsJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "[]"
            return AppPreferences.getCustomFlashcardsJson(this@MainActivity)
        }

        @JavascriptInterface
        fun saveCustomFlashcardsJson(json: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            val raw = json.orEmpty()
            if (isValidJsonStructure(raw, 2_000_000, expectArray = true)) {
                AppPreferences.saveCustomFlashcardsJson(this@MainActivity, raw)
            }
        }

        @JavascriptInterface
        fun openNavigationDrawer() {
            if (!isTrustedBridgeWebViewSync(hostWebView) || binding.rootContainer == null) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    runUiSafely("Open Navigation Drawer") { showNavigationDrawerDialog() }
                }
            }
        }

        @JavascriptInterface
        fun getStudentName(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return ""
            return AppPreferences.getStudentName(this@MainActivity)
        }

        @JavascriptInterface
        fun isOnboardingDone(): Boolean {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return false
            return AppPreferences.isOnboardingDone(this@MainActivity)
        }

        @JavascriptInterface
        fun getDailyTargetGoal(): Int {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return 25
            return AppPreferences.getDailyTargetGoal(this@MainActivity)
        }

        @JavascriptInterface
        fun setDailyTargetGoal(goal: Int) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            AppPreferences.setDailyTargetGoal(this@MainActivity, goal.coerceIn(5, 200))
        }

        @JavascriptInterface
        fun updateTopBarTargetBadge(done: Int, total: Int) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            val todayKey = java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
                timeZone = java.util.TimeZone.getTimeZone("Asia/Kolkata")
            }.format(java.util.Date())
            AppPreferences.setWidgetTargetDoneCount(this@MainActivity, todayKey, done.coerceIn(0, 100))
            runOnUiThread { if (!isFinishing && !isDestroyed) refreshTopBarTargetBadge(done, total) }
        }

        @JavascriptInterface
        fun updateTopBarStreakBadge(days: Int) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (!isFinishing && !isDestroyed) refreshTopBarStreakBadgeValue(days)
            }
        }

        @JavascriptInterface
        fun updateTopBarXpBadge(totalXp: Int) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (!isFinishing && !isDestroyed) refreshTopBarXpBadge(totalXp)
            }
        }

        @JavascriptInterface
        fun getStudentAvatar(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "scholar"
            return AppPreferences.getStudentAvatar(this@MainActivity)
        }

        @JavascriptInterface
        fun openStudentProfile() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    runUiSafely("Open Student Profile") { showStudentProfileDialog() }
                }
            }
        }

        @JavascriptInterface
        fun getTargetBoardScore(): Int {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return 90
            return AppPreferences.getTargetBoardScore(this@MainActivity)
        }

        @JavascriptInterface
        fun setFocusTimerActive(active: Boolean) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            AppPreferences.setFocusTimerActive(this@MainActivity, active)
        }

        @JavascriptInterface
        fun getUpdateRouterConfigJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            val saved = AppPreferences.getUpdateRouterJson(this@MainActivity)
            if (saved.isNotBlank()) return saved
            return runCatching {
                this@MainActivity.assets.open("update_router.json").use { it.readBytes().toString(Charsets.UTF_8) }
            }.getOrDefault("{}")
        }

        @JavascriptInterface
        fun getAppVersionInfo(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return bridgeGetAppVersionInfo()
        }

        @JavascriptInterface
        fun getStudentIdentityJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return FirebaseCommunityStore.getStudentIdentityJson(this@MainActivity)
        }

        @JavascriptInterface
        fun fetchLeaderboard(callbackId: String?, scope: String?, district: String?, eventId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeFetchLeaderboard(callbackId, scope, district, eventId)
        }

        @JavascriptInterface
        fun fetchLiveCommunityState(callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeFetchLiveCommunityState(callbackId)
        }

        @JavascriptInterface
        fun fetchCommunityGroups(callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeFetchCommunityGroups(callbackId)
        }

        @JavascriptInterface
        fun fetchCommunityMessages(
            callbackId: String?,
            groupId: Int,
            parentId: Int,
            scope: String?,
            district: String?
        ) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeFetchCommunityMessages(callbackId, groupId, parentId, scope, district)
        }

        @JavascriptInterface
        fun sendCommunityMessage(
            callbackId: String?,
            groupId: Int,
            content: String?,
            parentMessageId: Int,
            imagePath: String?
        ) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeSendCommunityMessage(callbackId, groupId, content, parentMessageId, imagePath)
        }

        @JavascriptInterface
        fun getGoogleAuthStateJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{\"configured\":false,\"signedIn\":false}"
            return bridgeGetGoogleAuthState()
        }

        @JavascriptInterface
        fun getFirebaseIdToken(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return ""
            val cached = EncryptedAuthPrefs.getString(this@MainActivity, AppPreferences.KEY_GOOGLE_ID_TOKEN)
            val expiryMs = EncryptedAuthPrefs.getLong(this@MainActivity, AppPreferences.KEY_GOOGLE_EXPIRY_MS)
            if (cached.isNotBlank() && expiryMs > System.currentTimeMillis() + 60_000L) {
                return cached
            }
            lifecycleScope.launch(Dispatchers.IO) {
                runCatching { GoogleSignInManager.ensureFreshIdToken(this@MainActivity) }
            }
            return cached
        }

        @JavascriptInterface
        fun getFirebaseIdTokenAsync(callbackId: String?) {
            bridgeGetFirebaseIdTokenAsync(hostWebView, callbackId)
        }

        @JavascriptInterface
        fun getQuestionOverridesJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return com.abhyasos.prep.AdminPanelManager.getLocalQuestionOverridesJson(this@MainActivity)
        }

        @JavascriptInterface
        fun getFeatureControlsJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return AppPreferences.getFeatureControlsJson(this@MainActivity)
        }

        @JavascriptInterface
        fun setFeatureControlsJson(payloadJson: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            if (!isValidJsonStructure(payloadJson.orEmpty(), 65_536, expectArray = false)) return
            AppPreferences.setFeatureControlsJson(this@MainActivity, payloadJson.orEmpty())
        }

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
        fun setPreLoginGateActive(active: Boolean) {
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    bridgeSetPreLoginGateActive(active)
                }
            }
        }

        @JavascriptInterface
        fun setGuestModeActive(active: Boolean) {
            if (isTrustedBridgeWebViewSync(hostWebView)) {
                val allowGuest = active && GoogleSignInManager.currentUser(this@MainActivity) == null
                AppPreferences.setPortalGuestModeActive(this@MainActivity, allowGuest)
                isPortalGuestMode = allowGuest
                isPreLoginGateActive = !allowGuest && GoogleSignInManager.isConfigured() && GoogleSignInManager.currentUser(this@MainActivity) == null
                runOnUiThread {
                    bridgeSetGuestModeActive(allowGuest)
                }
            }
        }

        @JavascriptInterface
        fun triggerAutoGoogleOneTap() {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeTriggerAutoGoogleOneTap()
                }
            }
        }

        @JavascriptInterface
        fun dismissRecentLoginHint() {
            runOnUiThread {
                if (isTrustedBridgeWebView(hostWebView)) {
                    bridgeDismissRecentLoginHint()
                }
            }
        }

        @JavascriptInterface
        fun setPolicyConsentAccepted(accepted: Boolean) {
            if (isTrustedBridgeWebViewSync(hostWebView)) {
                bridgeSetPolicyConsentAccepted(accepted)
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
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            cachedCompletedTestsCount = count.coerceAtLeast(0)
        }

        @JavascriptInterface
        fun syncWidgetTargetProgress(doneCount: Int) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeSyncWidgetTargetProgress(doneCount)
        }

        @JavascriptInterface
        fun submitUninstallRequest(reason: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    bridgeSubmitUninstallRequest(reason)
                }
            }
        }

        @JavascriptInterface
        fun fetchOwnUninstallLockJson() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    bridgeFetchOwnUninstallLock()
                }
            }
        }

        @JavascriptInterface
        fun fetchAppConfigJson(docId: String?, callbackId: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    bridgeFetchAppConfig(docId, callbackId)
                }
            }
        }
    }


    open inner class TestsPortalBridge(hostWebView: WebView) : StudyPortalBridge(hostWebView) {
        @JavascriptInterface
        fun returnToDashboardFromDirectTest() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
                runUiSafely("Return to Dashboard") {
                    isDirectExamFromDashboard = false
                    switchTab(R.id.nav_dashboard)
                }
            }
        }

        @JavascriptInterface
        fun setExamMode(active: Boolean) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) applyExamModeUi(active)
            }
        }

        @JavascriptInterface
        fun enterExamLockMode() = enterExamLockMode(true, true)

        @JavascriptInterface
        fun enterExamLockMode(enablePinning: Boolean) = enterExamLockMode(enablePinning, true)

        @JavascriptInterface
        fun enterExamLockMode(enableScreenPinning: Boolean, enableDnd: Boolean) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) enterNativeExamLockMode(enableScreenPinning, enableDnd)
            }
        }

        @JavascriptInterface
        fun exitExamLockMode() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread { if (!isFinishing && !isDestroyed) exitNativeExamLockMode() }
        }

        @JavascriptInterface
        fun getExamEnvironmentStatus(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return buildExamEnvironmentStatusJson()
        }

        @JavascriptInterface
        fun getDeviceProtectionStatus(): String = getExamEnvironmentStatus()

        @JavascriptInterface
        fun openInternetPanel() = openInternetConnectivityPanel()

        @JavascriptInterface
        fun openInternetConnectivityPanel() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    bridgeOpenInternetConnectivityPanel()
                }
            }
        }

        @JavascriptInterface
        fun openAirplaneModeSettings() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
                suppressExamFocusViolationForPicker = true
                runCatching { startActivity(Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS)) }
                    .onFailure { runCatching { startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS)) } }
            }
        }

        @JavascriptInterface
        fun openDndPermissionSettings() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (!isTrustedBridgeWebViewSync(hostWebView)) return@runOnUiThread
                suppressExamFocusViolationForPicker = true
                runCatching { startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)) }
            }
        }

        @JavascriptInterface
        fun toggleDndMode() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    bridgeToggleDndMode()
                }
            }
        }

        @JavascriptInterface
        fun enableDndNow() {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    bridgeEnableDndNow()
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
        ) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeEvaluateSubjectiveAnswer(callbackId, questionText, studentAnswer, modelPointsJson, maxMarks)
        }

        @JavascriptInterface
        fun submitLeaderboardResult(resultJson: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            bridgeSubmitLeaderboardResult(resultJson)
        }

        @JavascriptInterface
        fun publishSectionLiveTest(payloadJson: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView)) {
                    bridgePublishSectionLiveTest(payloadJson)
                }
            }
        }
    }


    inner class WebAppBridge(hostWebView: WebView) : TestsPortalBridge(hostWebView) {
        @JavascriptInterface
        fun setStudyMedium(mediumCode: String) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            bridgeSetStudyMedium(mediumCode)
        }

        @JavascriptInterface
        fun setActiveLanguageSubject(langCode: String) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            bridgeSetActiveLanguageSubject(langCode)
        }

        @JavascriptInterface
        fun launchTestFromDashboard(configJson: String) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            if (!isValidJsonStructure(configJson, 200_000, expectArray = false)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) {
                    bridgeLaunchTestFromDashboard(configJson)
                }
            }
        }

        @JavascriptInterface
        fun downloadOfficialEbook(ebookId: String, url: String) = downloadOfficialEbook(ebookId, url, ebookId)

        @JavascriptInterface
        fun downloadOfficialEbook(ebookId: String, url: String, title: String) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            val cleanId = ebookId.trim()
            if (cleanId.isBlank() || cleanId.contains("..") || cleanId.contains("/") || cleanId.contains("\\") || url.isBlank()) return
            if (!isOfficialEbookUrlAllowed(url.trim())) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) {
                    enqueueOfficialEbookDownload(cleanId, url.trim(), title.take(120))
                }
            }
        }

        @JavascriptInterface
        fun isEbookDownloaded(ebookId: String?): Boolean {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return false
            val safeId = ebookId.orEmpty().trim()
            if (safeId.isBlank() || safeId.contains("..") || safeId.contains("/") || safeId.contains("\\")) return false
            return isOfficialEbookDownloaded(safeId)
        }

        @JavascriptInterface
        fun openDownloadedEbook(ebookId: String?): Boolean {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return false
            val safeId = ebookId.orEmpty().trim()
            if (safeId.isBlank() || safeId.contains("..") || safeId.contains("/") || safeId.contains("\\")) return false
            return openOfficialEbookPdf(safeId)
        }

        @JavascriptInterface
        fun openEbookPdfSession(ebookId: String?): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return openActivePdfRendererSessionJson(ebookId?.trim().orEmpty())
        }

        @JavascriptInterface
        fun renderEbookPdfPage(ebookId: String?, pageIndex: Int, scale: Double): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return renderActivePdfPageJson(ebookId?.trim().orEmpty(), pageIndex, scale)
        }

        @JavascriptInterface
        fun renderEbookPdfPage(ebookId: String?, pageIndex: Int, scale: Double, nightMode: Boolean): String {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return "{}"
            return renderActivePdfPageJson(ebookId?.trim().orEmpty(), pageIndex, scale, nightMode)
        }

        @JavascriptInterface
        fun closeEbookPdfSession(): Boolean {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return false
            closeActivePdfRendererSession()
            return true
        }

        @JavascriptInterface
        fun getPendingNativeCrashJson(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return ""
            return AppPreferences.getPendingNativeCrashJson(this@MainActivity)
        }

        @JavascriptInterface
        fun clearPendingNativeCrash(): Boolean {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return false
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
        fun setStudentName(name: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            AppPreferences.setStudentName(this@MainActivity, name?.trim().orEmpty().take(36))
            runOnUiThread { if (!isFinishing && !isDestroyed) applyMediumLocalizationToChrome() }
        }

        @JavascriptInterface
        fun setOnboardingDone(done: Boolean) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            AppPreferences.setOnboardingDone(this@MainActivity, done)
        }

        @JavascriptInterface
        fun setTargetBoardScore(score: Int) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            AppPreferences.setTargetBoardScore(this@MainActivity, score.coerceIn(60, 100))
        }

        @JavascriptInterface
        fun pinCountdownWidget(): String = pinExamCountdownWidget()

        @JavascriptInterface
        fun pinExamCountdownWidget(): String {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return "denied"
            return if (ExamCountdownWidgetProvider.requestPinWidget(this@MainActivity)) "pinned" else "fallback"
        }

        @JavascriptInterface
        fun syncCountdownWidget(payloadJson: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            if (!isValidJsonStructure(payloadJson.orEmpty(), 16_384, expectArray = false)) return
            bridgeSyncCountdownWidget(payloadJson)
        }

        @JavascriptInterface
        fun applyOnboardingWizardJson(payloadJson: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            if (!isValidJsonStructure(payloadJson.orEmpty(), 32_768, expectArray = false)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) {
                    bridgeApplyOnboardingWizardJson(payloadJson)
                }
            }
        }

        @JavascriptInterface
        fun setStudentIdentity(name: String?, district: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) return
            bridgeSetStudentIdentity(name, district)
        }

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

        private fun runVerifiedAdminAction(
            confirmTitle: String,
            confirmMessage: String,
            positiveLabel: String,
            onCancelled: (() -> Unit)? = null,
            action: () -> Unit
        ) {
            bridgeRunVerifiedAdminAction(hostWebView, confirmTitle, confirmMessage, positiveLabel, onCancelled, action)
        }

        @JavascriptInterface
        fun adminFetchDashboard() {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminFetchDashboard()
            }
        }

        @JavascriptInterface
        fun adminFetchSystemHealth(callbackId: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminFetchSystemHealth(callbackId)
            }
        }

        @JavascriptInterface
        fun adminFetchJobStatus(callbackId: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminFetchJobStatus(callbackId)
            }
        }

        @JavascriptInterface
        fun adminFetchBackupStatus(callbackId: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminFetchBackupStatus(callbackId)
            }
        }

        @JavascriptInterface
        fun adminTriggerBackup(callbackId: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminTriggerBackup(callbackId)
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
        fun getFeatureGrantsJson(uid: String?): String {
            return AppPreferences.getFeatureGrantsJson(this@MainActivity, uid.orEmpty())
        }

        @JavascriptInterface
        fun setFeatureGrantJson(uid: String?, featureId: String?, mode: String?) {
            bridgeSetFeatureGrantJson(hostWebView, uid, featureId, mode)
        }

        @JavascriptInterface
        fun requestOwnDataDeletion(reason: String?) {
            bridgeRequestOwnDataDeletion(hostWebView, reason)
        }

        @JavascriptInterface
        fun adminProcessDeletionRequest(targetUid: String?) {
            bridgeAdminProcessDeletionRequest(hostWebView, targetUid)
        }

        @JavascriptInterface
        fun adminRejectDeletionRequest(targetUid: String?) {
            bridgeAdminRejectDeletionRequest(hostWebView, targetUid)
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

        @JavascriptInterface
        fun adminFetchChapterNotes(classId: String?, subjectId: String?, chapterId: Int, callbackId: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminFetchChapterNotes(classId, subjectId, chapterId, callbackId)
            }
        }

        @JavascriptInterface
        fun adminSaveChapterNotes(payloadJson: String?, callbackId: String?) {
            val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_chapter_notes" }
            runVerifiedAdminAction(
                confirmTitle = "Save Chapter Notes",
                confirmMessage = "Publish these chapter notes to the PHP server?",
                positiveLabel = "Save",
                onCancelled = {
                    val cancelledJson = JSONObject()
                        .put("ok", false)
                        .put("op", "save")
                        .put("cancelled", true)
                        .put("error", "Action cancelled or denied.")
                        .toString()
                    broadcastJsEvent(
                        "if (window.onNativeAdminChapterNotesResult) window.onNativeAdminChapterNotesResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(cancelledJson)});"
                    )
                }
            ) {
                bridgeAdminSaveChapterNotes(payloadJson, callbackId)
            }
        }

        @JavascriptInterface
        fun adminFetchContentStatus(classId: String?, subjectId: String?, chapterId: Int, callbackId: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminFetchContentStatus(classId, subjectId, chapterId, callbackId)
            }
        }

        @JavascriptInterface
        fun adminUpdateContentStatus(classId: String?, subjectId: String?, chapterId: Int, newStatus: String?, publishAt: String?, callbackId: String?) {
            runOnUiThread {
                if (!isTrustedBridgeWebView(hostWebView, requiredTabId = R.id.nav_dashboard)) return@runOnUiThread
                bridgeAdminUpdateContentStatus(classId, subjectId, chapterId, newStatus, publishAt, callbackId)
            }
        }
    }


    companion object {
        const val ACTION_TRIGGER_TUTOR_OCR = "com.abhyasos.prep.action.TRIGGER_TUTOR_OCR"
        const val ACTION_SELECT_SCREEN_AREA = "com.abhyasos.prep.action.SELECT_SCREEN_AREA"
        private const val KEY_RENDERER_RECOVERY_ATTEMPTS = "renderer_recovery_attempts"
        internal const val MAX_DIAGRAM_IMAGE_BYTES = 8 * 1024 * 1024
    }
}
