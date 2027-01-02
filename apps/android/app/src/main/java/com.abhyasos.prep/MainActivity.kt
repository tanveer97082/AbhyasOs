package com.abhyasos.prep

import android.app.Dialog
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.ComponentCallbacks2
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.speech.SpeechRecognizer
import android.text.TextWatcher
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
import androidx.core.view.ViewCompat
import androidx.webkit.WebViewAssetLoader
import com.abhyasos.prep.databinding.ActivityMainBinding
import com.abhyasos.prep.databinding.DialogPrintStudioBinding
import com.abhyasos.prep.theme.NativeThemePalette
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.firebase.appcheck.FirebaseAppCheck
import kotlinx.coroutines.Job
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

/**
 * Primary native Android controller for Bihar Board Notes Pro.
 * Coordinates:
 * - Slim 46dp top app bar displaying "Bihar Board Notes Pro" / "बिहार बोर्ड नोट्स प्रो" and Settings
 * - 5-Tab Bottom Navigation: Dashboard, Notes & E-Books, Revision, Tests & Sets, Community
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
    internal val notesUnitBodyCache: MutableMap<String, LinearLayout> = LinkedHashMap()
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
    internal val trustedWebViewUrls = ConcurrentHashMap<WebView, String>()
    internal val webViewAssetLoader: WebViewAssetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
    }

    /**
     * Safely evaluates JavaScript on a WebView only when the activity is not finishing/destroyed
     * and the WebView is ready. Prevents IllegalStateException / NPE crashes during activity
     * teardown, config changes, or renderer recovery.
     */
    internal fun safeEvaluateJavascript(webView: WebView?, readyFlag: Boolean, script: String) {
        if (isFinishing || isDestroyed) return
        if (!readyFlag || webView == null) return
        runCatching {
            webView.evaluateJavascript(script, null)
        }.onFailure { e ->
            Log.w("MainActivity", "evaluateJavascript failed: ${e.message}")
        }
    }

    internal var activeStudioBinding: DialogPrintStudioBinding? = null
    internal var activeStudioDialog: BottomSheetDialog? = null
    internal var dashboardWebView: WebView? = null
    internal var notesWebView: WebView? = null
    internal var revisionWebView: WebView? = null
    internal var testsWebView: WebView? = null
    internal var tempPrintWebView: WebView? = null
    internal var portalModalDialog: Dialog? = null
    internal var signOutDialog: MaterialAlertDialogBuilder? = null
    internal var chapterSearchTextWatcher: TextWatcher? = null
    internal var portalModalWebView: WebView? = null
    internal var pendingInstallApkFile: File? = null
    internal var pendingOcrPhotoUri: Uri? = null
    internal var pendingOcrCallbackId: String = ""
    internal var pendingOcrUseUrdu: Boolean = false
    internal var lastOcrImageDataUrl: String = ""
    internal var lastExamFocusLostMs: Long = 0L
    internal var pendingFloatingTutorText: String = ""
    internal var portalStudentChromeOverride: Boolean? = null
    internal var portalAdminHomeTab: String = "home"
    internal var portalEffectiveRole: String = ""
    internal var inAppTutorDialog: BottomSheetDialog? = null
    internal var inAppTutorInput: EditText? = null
    internal var inAppTutorOutput: TextView? = null
    internal var inAppTutorBadge: TextView? = null
    internal var navDrawerDialog: Dialog? = null
    internal var screenCropDialog: Dialog? = null
    @Volatile
    internal var isPreLoginGateActive: Boolean = false
    @Volatile
    internal var isOnboardingWizardOpen: Boolean = false
    @Volatile
    internal var isPortalGuestMode: Boolean = false
    internal var autoOneTapAttemptedThisSession: Boolean = false

    /**
     * True once a signed-in user has been observed this session. Used on resume to
     * distinguish "app opened while signed out" (no prompt) from "the session was
     * lost while the app was backgrounded" (show the session-expired prompt once).
     */
    private var wasSignedIn: Boolean = false
    /**
     * Set once the native session-expired / sign-in prompt has been shown this
     * session; reset when a signed-in state is observed again so a future expiry
     * can prompt again. Also set after an explicit native sign-out so the "Signed
     * out" toast isn't followed by a redundant expiry prompt.
     */
    private var sessionExpiredPromptedThisSession: Boolean = false

    internal fun visibleSubjectSummaries(): List<SubjectSummaryModel> {
        val visible = subjectSummaries.filter { AppPreferences.isSubjectEnabled(this, it.id) }
        // Competitive tracks (NEET/JEE/IAT/CUET/olympiads...): Notes shows
        // ONLY the exam's fixed subjects. Board profiles untouched.
        val fixedBases = AppPreferences.getCompetitiveFixedSubjectBases(this) ?: return visible
        val filtered = visible.filter { AppPreferences.baseSubjectIdOf(it.id) in fixedBases }
        return filtered.ifEmpty { visible }
    }

    internal val imagePickerLauncher = registerForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        handleImagePickerResult(uri)
    }
    internal val ocrGalleryPickerLauncher = registerForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) runSelectedOcrOnUri(uri)
    }
    internal val ocrCameraLauncher = registerForActivityResult(ActivityResultContracts.TakePicture()) { success: Boolean ->
        handleOcrCameraResult(success)
    }
    internal val cameraPermissionLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted: Boolean ->
        handleCameraPermissionResult(granted)
    }
    internal val audioPermissionLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted: Boolean ->
        handleAudioPermissionResult(granted)
    }
    internal val overlayPermissionLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        handleOverlayPermissionResult()
    }
    internal val unknownSourcesLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        handleUnknownSourcesResult()
    }
    internal val studentProfileLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        runUiSafely("Refresh student profile") {
            handleStudentProfileActivityResult(result.resultCode, result.data)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleMainNewIntent(intent)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        rendererRecoveryAttempts = savedInstanceState?.getInt(KEY_RENDERER_RECOVERY_ATTEMPTS) ?: 0
        activeTabId = savedInstanceState?.getInt(KEY_ACTIVE_TAB_ID) ?: R.id.nav_dashboard
        notesLevel = NotesLevel.valueOf(savedInstanceState?.getString(KEY_NOTES_LEVEL) ?: NotesLevel.SUBJECTS.name)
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
        wasSignedIn = signedInUser != null
        runUiSafely("Initialize WebView") { configureWebViews() }
        setupTopBar()
        setupNotesNavigationAndUtilities()
        setupBottomNavigation()
        setupBackHandler()
        refreshOfficialNoticesBadgeAsync()

        showNotesLevel(NotesLevel.SUBJECTS)
        switchTab(R.id.nav_dashboard)
        runUiSafely("Load dashboard portal") { loadDashboardPortal() }
        runUiSafely("Apply app theme") { applyLiveThemeToUi() }
        if (!isPreLoginGateActive && intent?.getBooleanExtra("open_notices_drawer", false) == true) {
            intent.removeExtra("open_notices_drawer")
            binding.root.post { showOfficialBsebNoticesDrawer() }
        }
        runUiSafely("Refresh login gate state") { refreshLoginGateState() }
        loadInitialStudyDataAsync(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putInt(KEY_RENDERER_RECOVERY_ATTEMPTS, rendererRecoveryAttempts)
        outState.putInt(KEY_ACTIVE_TAB_ID, activeTabId)
        outState.putString(KEY_NOTES_LEVEL, notesLevel.name)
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
        registerEbookDownloadReceiver()
        // Native Phone Focus state may have changed while away — push a live
        // re-check into the WebView (FOCUS_ACTIVE / FOCUS_OFF + paused apps).
        broadcastJsEvent("if (typeof window.refreshPhoneFocusGate === 'function') window.refreshPhoneFocusGate();")
    }

    override fun onStop() {
        super.onStop()
        if (ebookDownloadReceiverRegistered) {
            runCatching { unregisterReceiver(ebookDownloadReceiver) }
            ebookDownloadReceiverRegistered = false
        }
    }

    override fun onResume() {
        super.onResume()
        handleMainOnResume()
        val wasSignedInBefore = wasSignedIn
        refreshLoginGateState()
        // Session was lost while the app was backgrounded (e.g. WebView sign-out
        // or server-side expiry): surface the native session-expired prompt once.
        if (isPreLoginGateActive && wasSignedInBefore && !sessionExpiredPromptedThisSession) {
            handleSessionExpired()
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 7402) {
            val granted = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED
            Log.d("MainActivity", "POST_NOTIFICATIONS permission granted=$granted")
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        runUiSafely("Refresh app theme") {
            SystemBarInsets.applyDisplayCutoutMode(window)
            if (isBindingInitialized()) {
                ViewCompat.requestApplyInsets(binding.rootContainer)
            }
            applyLiveThemeToUi()
        }
    }

    /**
     * Recomputes isPortalGuestMode / isPreLoginGateActive from the current
     * GoogleSignInManager state + preferences, and refreshes the native UI
     * (top bar chip, action visibility, chrome, WebView auth state) when
     * something changed. Call this at the end of onCreate, in onResume, and
     * after any sign-in or sign-out completes.
     */
    internal fun refreshLoginGateState() {
        val signedInUser = GoogleSignInManager.currentUser(this)
        if (signedInUser != null && AppPreferences.isPortalGuestModeActive(this)) {
            AppPreferences.setPortalGuestModeActive(this, false)
        }
        val nowSignedIn = signedInUser != null
        val nowGuest = !nowSignedIn && AppPreferences.isPortalGuestModeActive(this)
        val nowGate = !nowGuest && GoogleSignInManager.isConfigured() && !nowSignedIn
        val changed = isPortalGuestMode != nowGuest || isPreLoginGateActive != nowGate
        if (nowSignedIn) {
            wasSignedIn = true
            sessionExpiredPromptedThisSession = false
        } else if (wasSignedIn) {
            // Signed out outside the native flow (e.g. WebView sign-out): the
            // next resume will surface the session-expired prompt once.
            wasSignedIn = false
        }
        isPortalGuestMode = nowGuest
        isPreLoginGateActive = nowGate
        if (changed && isBindingInitialized() && !isFinishing && !isDestroyed) {
            runOnUiThread {
                applyMediumLocalizationToChrome()
                refreshGoogleAuthTopBarChip()
                refreshTopBarActionVisibility()
                pushNativeStateToWebViews()
            }
        }
    }

    /**
     * Entry point for the account / auth flow from the nav drawer, top bar and
     * profile screen. Enriched to differentiate signed-in vs guest users:
     *   - already signed in → "Already signed in" toast + open the student
     *     profile instead of the login modal
     *   - not signed in → open the portal account modal on the dashboard
     *     WebView (existing behaviour), honouring pendingOpenAuthModalInDashboard
     *
     * Note: `openAccountAuthFlow()` is also declared as an extension function in
     * `MainActivityTopBarAndVoice.kt` (owned by subagent 1 — not modified here).
     * Kotlin member preference makes this member the target of all existing
     * call sites, so every caller gets the enriched behaviour without touching
     * that file.
     */
    internal fun openAccountAuthFlow() {
        if (isFinishing || isDestroyed) return
        val signedInUser = GoogleSignInManager.currentUser(this)
        if (signedInUser != null && !isPortalGuestMode) {
            Toast.makeText(this, getString(R.string.already_signed_in), Toast.LENGTH_SHORT).show()
            showStudentProfileDialog()
            return
        }
        if (isPreLoginGateActive) return
        openAccountModalOnDashboard()
    }

    private fun openAccountModalOnDashboard() {
        val currentUri = dashboardWebView?.url?.let { runCatching { android.net.Uri.parse(it) }.getOrNull() }
        val onDashboardPortal = currentUri?.host.equals(APP_ASSETS_HOST, ignoreCase = true) &&
            currentUri?.path == "/assets/exam_portal.html" &&
            currentUri?.query?.contains("mode=dashboard") == true
        if (dashboardWebViewReady && onDashboardPortal) {
            pendingOpenAuthModalInDashboard = false
            if (activeTabId != R.id.nav_dashboard) {
                switchTab(R.id.nav_dashboard)
            }
            dashboardWebView?.evaluateJavascript(
                "if (window.openPortalAccountModal) window.openPortalAccountModal();",
                null
            )
        } else {
            pendingOpenAuthModalInDashboard = true
            switchTab(R.id.nav_dashboard)
        }
    }

    /**
     * Native sign-out flow: confirmation dialog → clear Google sign-in state +
     * guest mode via bridgeRequestGoogleSignOut() → refresh top bar chip +
     * action visibility → return to dashboard tab + reload dashboard portal →
     * "Signed out" toast.
     */
    internal fun performSignOut() {
        if (isFinishing || isDestroyed) return
        signOutDialog = MaterialAlertDialogBuilder(this)
            .setTitle(getString(R.string.logout_confirm_title))
            .setMessage(getString(R.string.logout_confirm_message))
            .setNegativeButton(getString(R.string.logout_confirm_no)) { _, _ -> signOutDialog = null }
            .setPositiveButton(getString(R.string.logout_confirm_yes)) { _, _ ->
                signOutDialog = null
                confirmAndSignOut()
            }
            .setCancelable(false)
        signOutDialog?.show()
    }

    private fun confirmAndSignOut() {
        runOnUiThread {
            AppPreferences.setPortalGuestModeActive(this, false)
            isPortalGuestMode = false
            wasSignedIn = false
            sessionExpiredPromptedThisSession = true
        }
        // Existing helper: Firebase sign out, clears WebView storage, refreshes
        // the Google auth chip + top-bar visibility and notifies the portal
        // (onNativeSignedOut).
        bridgeRequestGoogleSignOut()
        runOnUiThread {
            refreshGoogleAuthTopBarChip()
            refreshTopBarActionVisibility()
            if (activeTabId != R.id.nav_dashboard) {
                switchTab(R.id.nav_dashboard)
            } else {
                runUiSafely("Reload dashboard portal after sign-out") { loadDashboardPortal() }
            }
            Toast.makeText(this, getString(R.string.toast_signed_out), Toast.LENGTH_SHORT).show()
        }
    }

    /**
     * Native session-expiry prompt. Shown at most once per session:
     * "Session expired — sign in again?" → "Sign in" opens the account auth
     * flow, "OK" dismisses. The prompt flag is reset by refreshLoginGateState()
     * when a signed-in state is observed again.
     */
    internal fun handleSessionExpired() {
        if (isFinishing || isDestroyed || sessionExpiredPromptedThisSession) return
        sessionExpiredPromptedThisSession = true
        runOnUiThread {
            MaterialAlertDialogBuilder(this)
                .setTitle(getString(R.string.session_expired_title))
                .setMessage(getString(R.string.session_expired_message))
                .setNegativeButton(getString(R.string.session_expired_ok)) { _, _ -> }
                .setPositiveButton(getString(R.string.session_expired_sign_in)) { _, _ ->
                    sessionExpiredPromptedThisSession = false
                    openAccountModalOnDashboard()
                }
                .setCancelable(false)
                .show()
        }
    }

    /**
     * Entry point for WebView-reported auth loss (HTTP 401 / session lost).
     * Kept as a plain method so bridge or evaluateJavascript result handling
     * can invoke it without changing any @JavascriptInterface signature.
     */
    internal fun onSessionExpiredFromWeb() {
        runOnUiThread { handleSessionExpired() }
    }

    inner class NotesReaderBridge(private val hostWebView: WebView) {
        @JavascriptInterface
        fun reportWebError(message: String?, stackTrace: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) logRedactedWebError(message, stackTrace)
        }
    }

    open inner class StudyPortalBridge(protected val hostWebView: WebView) {
        protected fun isValidJsonStructure(raw: String, maxLen: Int, expectArray: Boolean? = null): Boolean =
            isValidBridgeJsonStructure(raw, maxLen, expectArray)

        // ---- Theme, chrome & preferences ----
        @JavascriptInterface
        fun isDarkThemeActive(): Boolean = isTrustedBridgeWebViewSync(hostWebView) && AppPreferences.isDarkThemeActive(this@MainActivity)
        @JavascriptInterface
        fun getThemeMode(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "" else AppPreferences.getResolvedThemeKey(this@MainActivity)
        @JavascriptInterface
        fun syncAppTheme(themeId: String?, statusBarHex: String?, isLightTheme: Boolean): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "" else bridgeSyncAppTheme(themeId, statusBarHex, isLightTheme)
        @JavascriptInterface
        fun getCustomAccentHex(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "" else AppPreferences.getCustomAccentHex(this@MainActivity)
        @JavascriptInterface
        fun getEnabledSubjectsJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "[]" else AppPreferences.getEnabledSubjectsJson(this@MainActivity)
        @JavascriptInterface
        fun getStudyMedium(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "hi" else AppPreferences.getStudyMedium(this@MainActivity).prefValue
        @JavascriptInterface
        fun syncRoleChrome(effectiveRole: String?, demoStudentActive: Boolean) =
            this@MainActivity.bridgeSyncRoleChrome(hostWebView, effectiveRole, demoStudentActive)
        @JavascriptInterface
        fun getActiveLanguageSubject(): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "hindi" else AppPreferences.getActiveLanguageSubject(this@MainActivity).prefValue
        @JavascriptInterface
        fun getQuickRevisionJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else AppPreferences.getQuickRevisionJson(this@MainActivity)
        @JavascriptInterface
        fun saveQuickRevisionJson(json: String) = this@MainActivity.bridgeSaveQuickRevisionJson(hostWebView, json)
        @JavascriptInterface
        fun getDefaultPracticeMode(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "timed" else AppPreferences.getDefaultPracticeMode(this@MainActivity)
        @JavascriptInterface
        fun performOptionHapticFeedback() {
            if (isTrustedBridgeWebViewSync(hostWebView)) this@MainActivity.performOptionHapticFeedback()
        }

        // ---- Study data, team rooms & printing ----
        @JavascriptInterface
        fun teamRoomUpsert(code: String?, payloadJson: String?, callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeTeamDocUpsert("exam_rooms", code, payloadJson, callbackId)
        }
        @JavascriptInterface
        fun teamRoomFetch(code: String?, callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeTeamRoomFetch(code, callbackId)
        }
        @JavascriptInterface
        fun teamDocUpsert(collectionName: String?, docId: String?, payloadJson: String?, callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeTeamDocUpsert(collectionName, docId, payloadJson, callbackId)
        }
        @JavascriptInterface
        fun getSubjectsIndexJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "[]" else bridgeGetSubjectsIndexJson()
        @JavascriptInterface
        fun getSubjectsIndexJsonAsync(callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeGetSubjectsIndexJsonAsync(hostWebView, callbackId)
        }
        @JavascriptInterface
        fun getSubjectJson(subjectId: String, chapterIdsJson: String): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else bridgeGetSubjectJson(subjectId.trim().take(48), chapterIdsJson.take(4_096))
        @JavascriptInterface
        fun getSubjectJsonAsync(subjectId: String, chapterIdsJson: String, callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) {
                bridgeGetSubjectJsonAsync(hostWebView, subjectId.trim().take(48), chapterIdsJson.take(4_096), callbackId)
            }
        }
        @JavascriptInterface
        fun getModelPapersJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "[]" else bridgeGetModelPapersJson()
        @JavascriptInterface
        fun getModelPapersJsonAsync(callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeGetModelPapersJsonAsync(hostWebView, callbackId)
        }
        @JavascriptInterface
        fun getModelPaperJson(paperId: String): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else bridgeGetModelPaperJson(paperId.trim().take(80))
        @JavascriptInterface
        fun getModelPaperJsonAsync(paperId: String, callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeGetModelPaperJsonAsync(hostWebView, paperId.trim().take(80), callbackId)
        }
        @JavascriptInterface
        fun getPracticeBankJson(subjectId: String): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else bridgeGetPracticeBankJson(subjectId.trim().take(48))
        @JavascriptInterface
        fun getPracticeBankJsonAsync(subjectId: String, callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeGetPracticeBankJsonAsync(hostWebView, subjectId.trim().take(48), callbackId)
        }
        @JavascriptInterface
        fun getTopicTaxonomyJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else bridgeGetTopicTaxonomyJson()
        @JavascriptInterface
        fun getTopicTaxonomyJsonAsync(callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeGetTopicTaxonomyJsonAsync(hostWebView, callbackId)
        }
        @JavascriptInterface
        fun printCustomHtmlDocument(html: String, jobName: String) =
            this@MainActivity.bridgeDispatchPrintCustomHtml(hostWebView, html, jobName)
        @JavascriptInterface
        fun reportWebError(message: String?, stackTrace: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) logRedactedWebError(message, stackTrace)
        }

        // ---- Analytics, bookmarks, navigation & exports ----
        @JavascriptInterface
        fun getAnalyticsJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else AppPreferences.getAnalyticsJson(this@MainActivity)
        @JavascriptInterface
        fun saveAnalyticsJson(json: String) = this@MainActivity.bridgeSaveAnalyticsJson(hostWebView, json)
        @JavascriptInterface
        fun getBookmarksJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "[]" else AppPreferences.getBookmarksJson(this@MainActivity)
        @JavascriptInterface
        fun removeBookmark(subjectId: String, chapterId: Int) = this@MainActivity.bridgeRemoveBookmark(hostWebView, subjectId, chapterId)
        @JavascriptInterface
        fun getCompletedChaptersJson(): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else AppPreferences.getCompletedChaptersJson(this@MainActivity)
        @JavascriptInterface
        fun getSavedQuestionsJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "[]" else AppPreferences.getSavedQuestionsJson(this@MainActivity)
        @JavascriptInterface
        fun saveSavedQuestionsJson(json: String) = this@MainActivity.bridgeSaveSavedQuestionsJson(hostWebView, json)
        @JavascriptInterface
        fun openChapterNotes(subjectId: String, chapterId: Int) = this@MainActivity.bridgeOpenChapterNotes(hostWebView, subjectId, chapterId)
        @JavascriptInterface
        fun openRevisionTab(subjectId: String, chapterId: Int) = this@MainActivity.bridgeOpenRevisionTab(hostWebView, subjectId, chapterId)
        @JavascriptInterface
        fun openDashboard() = switchTab(R.id.nav_dashboard)
        @JavascriptInterface
        fun setLeaderboardPage(enabled: Boolean) {
            if (enabled) {
                pendingOpenLeaderboardInDashboard = true
                switchTab(R.id.nav_dashboard)
            }
        }
        @JavascriptInterface
        fun setXpHubFullscreen(fullscreen: Boolean) = AppPreferences.setXpHubFullscreen(this@MainActivity, fullscreen)
        @JavascriptInterface
        fun openFocusShield() {
            switchTab(R.id.nav_dashboard)
            // Focus Shield sheet is shown from SettingsActivity; surface it via the
            // settings activity if available, otherwise just open dashboard.
            try {
                val intent = android.content.Intent(this@MainActivity, Class.forName("com.abhyasos.prep.settings.SettingsActivity"))
                intent.putExtra("focusShield", true)
                startActivity(intent)
            } catch (_: Exception) {
                // SettingsActivity may not be exported/available in all builds; silent no-op.
            }
        }
        @JavascriptInterface
        fun openSettingsFromWeb() = this@MainActivity.bridgeOpenSettingsFromWeb(hostWebView)
        @JavascriptInterface
        fun openSettings() = openSettingsFromWeb()
        @JavascriptInterface
        fun openNotices() = this@MainActivity.bridgeOpenNoticesFromWeb(hostWebView)
        @JavascriptInterface
        fun getUnreadNoticesCount(): Int = if (!isTrustedBridgeWebViewSync(hostWebView)) 0 else countUnreadOfficialNotices()
        @JavascriptInterface
        fun exportPdfReport() = exportPdfReport("AbhyasOS_Report")
        @JavascriptInterface
        fun exportPdfReport(title: String?) = printActiveWebView(title)
        @JavascriptInterface
        fun printActiveWebView(title: String?) = this@MainActivity.bridgeHandlePrintActiveWebView(hostWebView, title)
        @JavascriptInterface
        fun saveSilentPdf(fileName: String) = this@MainActivity.bridgeHandleSaveSilentPdf(hostWebView, fileName)
        @JavascriptInterface
        fun saveSilentPdf(html: String, fileName: String) = this@MainActivity.bridgeHandleSaveCustomSilentPdf(hostWebView, html, fileName)

        // ---- OCR, voice, notices, AI, focus & TTS ----
        @JavascriptInterface
        fun captureAndRecognizeAnswer() = captureAndRecognizeAnswer("answer_ocr")
        @JavascriptInterface
        fun captureAndRecognizeAnswer(callbackId: String?) = this@MainActivity.bridgeCaptureAndRecognizeAnswer(hostWebView, callbackId)
        @JavascriptInterface
        fun captureScreenAreaOcr(leftRatio: Float, topRatio: Float, widthRatio: Float, heightRatio: Float) =
            this@MainActivity.bridgeCaptureScreenAreaOcr(hostWebView, leftRatio, topRatio, widthRatio, heightRatio)
        @JavascriptInterface
        fun startVoiceDictation() = startVoiceDictation("voice_subj", "hi-IN")
        @JavascriptInterface
        fun startVoiceDictation(langCode: String?) = startVoiceDictation("voice_subj", langCode)
        @JavascriptInterface
        fun startVoiceDictation(callbackId: String?, langCode: String?) =
            this@MainActivity.bridgeStartVoiceDictation(hostWebView, callbackId, langCode)
        @JavascriptInterface
        fun stopVoiceDictation() = this@MainActivity.bridgeStopVoiceDictation()
        @JavascriptInterface
        fun fetchOfficialBsebNotices(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "[]" else bridgeFetchOfficialBsebNotices()
        @JavascriptInterface
        fun fetchOfficialBsebNoticesAsync(callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeFetchOfficialBsebNoticesAsync(callbackId)
        }
        @JavascriptInterface
        fun getOfflineAiModelStatus(): String = this@MainActivity.bridgeGetOfflineAiModelStatus(hostWebView)
        @JavascriptInterface
        fun getAiModelTier(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "lite" else AppPreferences.getAiModelTier(this@MainActivity)
        @JavascriptInterface
        fun explainInAasanBhasha(inputText: String?, requestId: String?) = explainInAasanBhasha(inputText, "", requestId)
        @JavascriptInterface
        fun explainInAasanBhasha(inputText: String?, mediumCode: String?, requestId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeExplainInAasanBhasha(inputText, mediumCode, requestId)
        }
        @JavascriptInterface
        fun isUninstallProtectionActive(): Boolean = false
        @JavascriptInterface
        fun enableUninstallProtection(adminPinHash: String) = enableUninstallProtection(adminPinHash, "")
        @JavascriptInterface
        fun enableUninstallProtection(adminPinHash: String, approvalUid: String) =
            bridgeEnableUninstallProtection(hostWebView, adminPinHash, approvalUid)
        @JavascriptInterface
        fun requestAdminUninstallApproval(enteredPinOrToken: String): Boolean = true
        @JavascriptInterface
        fun releaseUninstallProtectionNatively() = bridgeReleaseUninstallProtection(hostWebView)
        @JavascriptInterface
        fun getDigitalWellbeingReport(): String = bridgeGetDigitalWellbeingReport(hostWebView)
        @JavascriptInterface
        fun getNativeFocusReport(): String = getDigitalWellbeingReport()
        @JavascriptInterface
        fun getDeviceOemInfo(): String = bridgeGetDeviceOemInfo(hostWebView)
        @JavascriptInterface
        fun openOemStoreUpdate(storePackage: String, storeDeepLink: String) =
            bridgeOpenOemStoreUpdate(hostWebView, storePackage, storeDeepLink)
        @JavascriptInterface
        fun getPhoneFocusState(): String = this@MainActivity.bridgeGetPhoneFocusState(hostWebView)
        @JavascriptInterface
        fun openPhoneFocusSettings() = bridgeOpenPhoneFocusSettings(hostWebView)
        @JavascriptInterface
        fun speakText(text: String?, langCode: String?) =
            speakText(text, langCode, AppPreferences.getTtsSpeechRate(this@MainActivity))
        @JavascriptInterface
        fun speakText(text: String?, langCode: String?, rate: Float) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeSpeakText(text, langCode, rate)
        }
        @JavascriptInterface
        fun stopSpeaking() = this@MainActivity.bridgeStopSpeaking(hostWebView)
        @JavascriptInterface
        fun isFloatingAiBubbleEnabled(): Boolean =
            isTrustedBridgeWebViewSync(hostWebView) && (AppPreferences.isFloatingAiBubbleEnabled(this@MainActivity) || FloatingAiTutorService.isRunning)

        // ---- Flashcards, profile chrome & community ----
        @JavascriptInterface
        fun getCustomFlashcardsJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "[]" else AppPreferences.getCustomFlashcardsJson(this@MainActivity)
        @JavascriptInterface
        fun saveCustomFlashcardsJson(json: String?) = this@MainActivity.bridgeSaveCustomFlashcardsJson(hostWebView, json)
        @JavascriptInterface
        fun openNavigationDrawer() = this@MainActivity.bridgeOpenNavigationDrawer(hostWebView)
        @JavascriptInterface
        fun setAdminHomeTab(tab: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            val clean = tab?.trim()?.lowercase(Locale.ENGLISH).orEmpty()
            portalAdminHomeTab = if (clean in setOf("home", "users", "content", "system")) clean else "home"
        }
        @JavascriptInterface
        fun setEffectiveRole(role: String?) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            portalEffectiveRole = role?.trim()?.lowercase(Locale.ENGLISH).orEmpty()
        }
        @JavascriptInterface
        fun getStudentName(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "" else AppPreferences.getStudentName(this@MainActivity)
        @JavascriptInterface
        fun isOnboardingDone(): Boolean = isTrustedBridgeWebViewSync(hostWebView) && AppPreferences.isOnboardingDone(this@MainActivity)
        @JavascriptInterface
        fun setOnboardingWizardOpen(open: Boolean) {
            if (!isTrustedBridgeWebViewSync(hostWebView)) return
            runOnUiThread {
                if (isTrustedBridgeWebViewSync(hostWebView) && isOnboardingWizardOpen != open) {
                    isOnboardingWizardOpen = open
                    updateTopBarVisibility()
                    updateBackCallbackState()
                }
            }
        }
        @JavascriptInterface
        fun getDailyTargetGoal(): Int = if (!isTrustedBridgeWebViewSync(hostWebView)) 25 else AppPreferences.getDailyTargetGoal(this@MainActivity)
        @JavascriptInterface
        fun setDailyTargetGoal(goal: Int) {
            if (isTrustedBridgeWebViewSync(hostWebView)) AppPreferences.setDailyTargetGoal(this@MainActivity, goal.coerceIn(5, 200))
        }
        @JavascriptInterface
        fun updateTopBarTargetBadge(done: Int, total: Int) = this@MainActivity.bridgeUpdateTopBarTargetBadge(hostWebView, done, total)
        @JavascriptInterface
        fun updateTopBarStreakBadge(days: Int) = this@MainActivity.bridgeUpdateTopBarStreakBadge(hostWebView, days)
        @JavascriptInterface
        fun updateTopBarXpBadge(totalXp: Int) = this@MainActivity.bridgeUpdateTopBarXpBadge(hostWebView, totalXp)
        @JavascriptInterface
        fun getStudentAvatar(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "scholar" else AppPreferences.getStudentAvatar(this@MainActivity)
        @JavascriptInterface
        fun setFocusTimerActive(active: Boolean) {
            if (isTrustedBridgeWebViewSync(hostWebView)) AppPreferences.setFocusTimerActive(this@MainActivity, active)
        }
        @JavascriptInterface
        fun getUpdateRouterConfigJson(): String = this@MainActivity.bridgeGetUpdateRouterConfigJson(hostWebView)
        @JavascriptInterface
        fun getStudentIdentityJson(): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else FirebaseCommunityStore.getStudentIdentityJson(this@MainActivity)
        @JavascriptInterface
        fun fetchCommunityGroups(callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeFetchCommunityGroups(callbackId)
        }
        @JavascriptInterface
        fun fetchCommunityMessages(callbackId: String?, groupId: Int, parentId: Int, scope: String?, district: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeFetchCommunityMessages(callbackId, groupId, parentId, scope, district)
        }
        @JavascriptInterface
        fun sendCommunityMessage(callbackId: String?, groupId: Int, content: String?, parentMessageId: Int, imagePath: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeSendCommunityMessage(callbackId, groupId, content, parentMessageId, imagePath)
        }
        @JavascriptInterface
        fun reportCommunityMessage(callbackId: String?, messageId: Int) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeReportCommunityMessage(callbackId, messageId)
        }
        @JavascriptInterface
        fun fetchLeaderboard(callbackId: String?, scope: String?, district: String?, eventId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeFetchLeaderboard(callbackId, scope, district, eventId)
        }
        @JavascriptInterface
        fun fetchLiveCommunityState(callbackId: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeFetchLiveCommunityState(callbackId)
        }
        @JavascriptInterface
        fun getGoogleAuthStateJson(): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{\"configured\":false,\"signedIn\":false}" else bridgeGetGoogleAuthState()
        @JavascriptInterface
        fun getQuestionOverridesJson(): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else AdminPanelManager.getLocalQuestionOverridesJson(this@MainActivity)
        @JavascriptInterface
        fun getFeatureControlsJson(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else AppPreferences.getFeatureControlsJson(this@MainActivity)
        @JavascriptInterface
        fun setFeatureControlsJson(payloadJson: String?) =
            this@MainActivity.bridgeRunVerifiedAdminAction(
                hostWebView = hostWebView,
                confirmTitle = "Change Feature Controls",
                confirmMessage = "Overwrite feature-control flags?",
                positiveLabel = "Confirm"
            ) {
                bridgeSetFeatureControlsJson(hostWebView, payloadJson)
            }

        // ---- Cloud account + vault commands shared by every portal WebView ----
        // exam_portal.js is one shared bundle loaded by Dashboard, Revision and Tests;
        // sign-in, account linking and progress sync must live on StudyPortalBridge.
        @JavascriptInterface
        fun requestGoogleSignIn() = this@MainActivity.bridgeDispatchGoogleSignIn(hostWebView)
        @JavascriptInterface
        fun requestGoogleSignOut() = this@MainActivity.bridgeConfirmGoogleSignOut(hostWebView)
        @JavascriptInterface
        fun requestEmailPasswordSignIn(email: String?, password: String?) =
            this@MainActivity.bridgeDispatchEmailPasswordSignIn(hostWebView, email, password)
        @JavascriptInterface
        fun requestEmailPasswordSignUp(email: String?, password: String?) =
            this@MainActivity.bridgeDispatchEmailPasswordSignUp(hostWebView, email, password)
        @JavascriptInterface
        fun requestPhoneSendCode(phone: String?) = this@MainActivity.bridgeDispatchPhoneSendCode(hostWebView, phone)
        @JavascriptInterface
        fun requestPhoneVerifyCode(code: String?) = this@MainActivity.bridgeDispatchPhoneVerifyCode(hostWebView, code)
        @JavascriptInterface
        fun setPreLoginGateActive(active: Boolean) = this@MainActivity.bridgeDispatchSetPreLoginGateActive(hostWebView, active)
        @JavascriptInterface
        fun setGuestModeActive(active: Boolean) = this@MainActivity.bridgeDispatchSetGuestModeActive(hostWebView, active)
        @JavascriptInterface
        fun triggerAutoGoogleOneTap() = this@MainActivity.bridgeDispatchAutoGoogleOneTap(hostWebView)
        @JavascriptInterface
        fun dismissRecentLoginHint() = this@MainActivity.bridgeDispatchDismissRecentLoginHint(hostWebView)
        @JavascriptInterface
        fun setPolicyConsentAccepted(accepted: Boolean) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeSetPolicyConsentAccepted(accepted)
        }
        @JavascriptInterface
        fun sendPasswordResetEmail(email: String?) = this@MainActivity.bridgeDispatchPasswordResetEmail(hostWebView, email)
        @JavascriptInterface
        fun linkEmailPassword(email: String?, password: String?) =
            this@MainActivity.bridgeDispatchLinkEmailPassword(hostWebView, email, password)
        @JavascriptInterface
        fun updatePassword(newPassword: String?) = this@MainActivity.bridgeConfirmUpdatePassword(hostWebView, newPassword)
        @JavascriptInterface
        fun sendPhoneLinkCode(phone: String?) = this@MainActivity.bridgeDispatchSendPhoneLinkCode(hostWebView, phone)
        @JavascriptInterface
        fun verifyPhoneLinkCode(code: String?) = this@MainActivity.bridgeDispatchVerifyPhoneLinkCode(hostWebView, code)
        @JavascriptInterface
        fun unlinkProvider(providerId: String?) = this@MainActivity.bridgeConfirmUnlinkProvider(hostWebView, providerId)
        @JavascriptInterface
        fun syncCloudVault(localPayloadJson: String?) = this@MainActivity.bridgeDispatchSyncCloudVault(hostWebView, localPayloadJson)
        @JavascriptInterface
        fun syncCompletedTestsCount(count: Int) {
            if (isTrustedBridgeWebViewSync(hostWebView)) cachedCompletedTestsCount = count.coerceAtLeast(0)
        }
        @JavascriptInterface
        fun syncWidgetTargetProgress(doneCount: Int) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeSyncWidgetTargetProgress(doneCount)
        }
        @JavascriptInterface
        fun submitUninstallRequest(reason: String?) = this@MainActivity.bridgeDispatchSubmitUninstallRequest(hostWebView, reason)
        @JavascriptInterface
        fun fetchOwnUninstallLockJson() = this@MainActivity.bridgeDispatchFetchOwnUninstallLock(hostWebView)
        @JavascriptInterface
        fun fetchAppConfigJson(docId: String?, callbackId: String?) =
            this@MainActivity.bridgeDispatchFetchAppConfig(hostWebView, docId, callbackId)
    }

    open inner class TestsPortalBridge(hostWebView: WebView) : StudyPortalBridge(hostWebView) {
        @JavascriptInterface
        fun returnToDashboardFromDirectTest() = this@MainActivity.bridgeReturnToDashboardFromDirectTest(hostWebView)
        @JavascriptInterface
        fun setExamMode(active: Boolean) = this@MainActivity.bridgeSetExamMode(hostWebView, active)
        @JavascriptInterface
        fun enterExamLockMode() = enterExamLockMode(true, true)
        @JavascriptInterface
        fun enterExamLockMode(enablePinning: Boolean) = enterExamLockMode(enablePinning, true)
        @JavascriptInterface
        fun enterExamLockMode(enableScreenPinning: Boolean, enableDnd: Boolean) =
            this@MainActivity.bridgeEnterExamLockMode(hostWebView, enableScreenPinning, enableDnd)
        @JavascriptInterface
        fun exitExamLockMode() = this@MainActivity.bridgeExitExamLockMode(hostWebView)
        @JavascriptInterface
        fun getExamEnvironmentStatus(): String = if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else buildExamEnvironmentStatusJson()
        @JavascriptInterface
        fun getDeviceProtectionStatus(): String = getExamEnvironmentStatus()
        @JavascriptInterface
        fun openInternetConnectivityPanel() = this@MainActivity.bridgeDispatchOpenInternetConnectivityPanel(hostWebView)
        @JavascriptInterface
        fun openAirplaneModeSettings() = this@MainActivity.bridgeOpenAirplaneModeSettings(hostWebView)
        @JavascriptInterface
        fun openDndPermissionSettings() = this@MainActivity.bridgeOpenDndPermissionSettings(hostWebView)
        @JavascriptInterface
        fun enableDndNow() = this@MainActivity.bridgeDispatchEnableDndNow(hostWebView)
        @JavascriptInterface
        fun evaluateSubjectiveAnswer(
            callbackId: String?,
            questionText: String?,
            studentAnswer: String?,
            modelPointsJson: String?,
            maxMarks: Int
        ) {
            if (isTrustedBridgeWebViewSync(hostWebView)) {
                bridgeEvaluateSubjectiveAnswer(callbackId, questionText, studentAnswer, modelPointsJson, maxMarks)
            }
        }
        @JavascriptInterface
        fun submitLeaderboardResult(resultJson: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) bridgeSubmitLeaderboardResult(resultJson)
        }
        @JavascriptInterface
        fun publishSectionLiveTest(payloadJson: String?) =
            this@MainActivity.bridgeDispatchPublishSectionLiveTest(hostWebView, payloadJson)
    }

    inner class WebAppBridge(hostWebView: WebView) : TestsPortalBridge(hostWebView) {
        // ---- Dashboard, ebooks, PDF sessions, OTA & onboarding ----
        @JavascriptInterface
        fun setStudyMedium(mediumCode: String) {
            if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) bridgeSetStudyMedium(mediumCode)
        }
        @JavascriptInterface
        fun setActiveLanguageSubject(langCode: String) {
            if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) bridgeSetActiveLanguageSubject(langCode)
        }
        @JavascriptInterface
        fun launchTestFromDashboard(configJson: String) =
            this@MainActivity.bridgeDispatchLaunchTestFromDashboard(hostWebView, configJson)
        @JavascriptInterface
        fun downloadOfficialEbook(ebookId: String, url: String) = downloadOfficialEbook(ebookId, url, ebookId)
        @JavascriptInterface
        fun downloadOfficialEbook(ebookId: String, url: String, title: String) =
            this@MainActivity.bridgeDispatchDownloadOfficialEbook(hostWebView, ebookId, url, title)
        @JavascriptInterface
        fun isEbookDownloaded(ebookId: String?): Boolean = this@MainActivity.bridgeIsEbookDownloadedSafe(hostWebView, ebookId)
        @JavascriptInterface
        fun openDownloadedEbook(ebookId: String?): Boolean = this@MainActivity.bridgeOpenDownloadedEbookSafe(hostWebView, ebookId)
        @JavascriptInterface
        fun openEbookPdfSession(ebookId: String?): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else openActivePdfRendererSessionJson(ebookId?.trim().orEmpty())
        @JavascriptInterface
        fun renderEbookPdfPage(ebookId: String?, pageIndex: Int, scale: Double): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else renderActivePdfPageJson(ebookId?.trim().orEmpty(), pageIndex, scale)
        @JavascriptInterface
        fun renderEbookPdfPage(ebookId: String?, pageIndex: Int, scale: Double, nightMode: Boolean): String =
            if (!isTrustedBridgeWebViewSync(hostWebView)) "{}" else renderActivePdfPageJson(ebookId?.trim().orEmpty(), pageIndex, scale, nightMode)
        @JavascriptInterface
        fun applyOtaUpdate() = this@MainActivity.bridgeConfirmApplyOtaUpdate(hostWebView)
        @JavascriptInterface
        fun setOnboardingDone(done: Boolean) {
            if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) AppPreferences.setOnboardingDone(this@MainActivity, done)
        }
        @JavascriptInterface
        fun syncCountdownWidget(payloadJson: String?) = this@MainActivity.bridgeDispatchSyncCountdownWidget(hostWebView, payloadJson)
        @JavascriptInterface
        fun applyOnboardingWizardJson(payloadJson: String?) = this@MainActivity.bridgeDispatchApplyOnboardingWizardJson(hostWebView, payloadJson)
        @JavascriptInterface
        fun setStudentIdentity(name: String?, district: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView, requiredTabId = R.id.nav_dashboard)) bridgeSetStudentIdentity(name, district)
        }
        @JavascriptInterface
        fun closeActiveLiveTest() = this@MainActivity.bridgeConfirmCloseActiveLiveTest(hostWebView)

        // ---- Admin & CMS bridge ----
        @JavascriptInterface
        fun adminFetchDashboard() = this@MainActivity.bridgeDispatchDashboardAdminCall(hostWebView) { bridgeAdminFetchDashboard() }
        @JavascriptInterface
        fun adminFetchSystemHealth(callbackId: String?) =
            this@MainActivity.bridgeDispatchDashboardAdminCall(hostWebView) { bridgeAdminFetchSystemHealth(callbackId) }
        @JavascriptInterface
        fun adminFetchJobStatus(callbackId: String?) =
            this@MainActivity.bridgeDispatchDashboardAdminCall(hostWebView) { bridgeAdminFetchJobStatus(callbackId) }
        @JavascriptInterface
        fun adminFetchBackupStatus(callbackId: String?) =
            this@MainActivity.bridgeDispatchDashboardAdminCall(hostWebView) { bridgeAdminFetchBackupStatus(callbackId) }
        @JavascriptInterface
        fun adminTriggerBackup(callbackId: String?) =
            this@MainActivity.bridgeRunVerifiedAdminAction(
                hostWebView = hostWebView,
                confirmTitle = "Trigger Backup",
                confirmMessage = "Run a full data backup now?",
                positiveLabel = "Backup"
            ) {
                bridgeAdminTriggerBackup(callbackId)
            }
        @JavascriptInterface
        fun adminInspectStudent(uid: String?) =
            this@MainActivity.bridgeRunVerifiedAdminAction(
                hostWebView = hostWebView,
                confirmTitle = "Inspect Student Vault",
                confirmMessage = "View this student's private data?",
                positiveLabel = "Inspect"
            ) {
                bridgeAdminInspectStudent(uid)
            }
        @JavascriptInterface
        fun adminUpdateUserRole(uid: String?, role: String?) =
            this@MainActivity.bridgeConfirmAdminUpdateUserRole(hostWebView, uid, role)
        @JavascriptInterface
        fun adminCreateDemoAccount(payloadJson: String?) =
            this@MainActivity.bridgeRunVerifiedAdminAction(
                hostWebView = hostWebView,
                confirmTitle = "Create Demo Account",
                confirmMessage = "Provision a new demo student account?",
                positiveLabel = "Create"
            ) {
                bridgeAdminCreateDemoAccount(payloadJson)
            }
        @JavascriptInterface
        fun getFeatureGrantsJson(uid: String?): String =
            if (isTrustedBridgeWebViewSync(hostWebView)) AppPreferences.getFeatureGrantsJson(this@MainActivity, uid.orEmpty()) else "{}"
        @JavascriptInterface
        fun setFeatureGrantJson(uid: String?, featureId: String?, mode: String?) {
            if (isTrustedBridgeWebViewSync(hostWebView)) {
                bridgeSetFeatureGrantJson(hostWebView, uid, featureId, mode)
            }
        }
        @JavascriptInterface
        fun requestOwnDataDeletion(reason: String?) = bridgeRequestOwnDataDeletion(hostWebView, reason)
        @JavascriptInterface
        fun adminProcessDeletionRequest(targetUid: String?) = bridgeAdminProcessDeletionRequest(hostWebView, targetUid)
        @JavascriptInterface
        fun adminRejectDeletionRequest(targetUid: String?) = bridgeAdminRejectDeletionRequest(hostWebView, targetUid)
        @JavascriptInterface
        fun adminUpdateCrashStatus(reportId: String?, status: String?) =
            this@MainActivity.bridgeConfirmAdminUpdateCrashStatus(hostWebView, reportId, status)
        @JavascriptInterface
        fun adminEndLiveTest(testId: String?) = this@MainActivity.bridgeConfirmAdminEndLiveTest(hostWebView, testId)
        @JavascriptInterface
        fun adminPublishLiveTest(payloadJson: String?) = this@MainActivity.bridgeConfirmAdminPublishLiveTest(hostWebView, payloadJson)
        @JavascriptInterface
        fun adminPublishBroadcast(payloadJson: String?) = this@MainActivity.bridgeConfirmAdminPublishBroadcast(hostWebView, payloadJson)
        @JavascriptInterface
        fun adminSaveQuestionOverride(payloadJson: String?) =
            this@MainActivity.bridgeConfirmAdminSaveQuestionOverride(hostWebView, payloadJson)
        @JavascriptInterface
        fun adminListCollection(collectionName: String?, callbackId: String?) =
            this@MainActivity.bridgeRunVerifiedAdminAction(
                hostWebView = hostWebView,
                confirmTitle = "List Collection",
                confirmMessage = "Read Firestore collection \"$collectionName\"?",
                positiveLabel = "Read"
            ) {
                bridgeAdminListCollection(collectionName, callbackId)
            }
        @JavascriptInterface
        fun adminUpsertDoc(relDocPath: String?, payloadJson: String?, callbackId: String?) =
            this@MainActivity.bridgeConfirmAdminUpsertDoc(hostWebView, relDocPath, payloadJson, callbackId)
        @JavascriptInterface
        fun adminResolveUninstallRequest(uid: String?, approve: Boolean, callbackId: String?) =
            this@MainActivity.bridgeConfirmAdminResolveUninstallRequest(hostWebView, uid, approve, callbackId)
        @JavascriptInterface
        fun adminFetchCustomRoles(callbackId: String?) =
            this@MainActivity.bridgeDispatchDashboardAdminCall(hostWebView) { bridgeAdminFetchCustomRoles(callbackId) }
        @JavascriptInterface
        fun adminFetchChapterNotes(classId: String?, subjectId: String?, chapterId: Int, callbackId: String?) =
            this@MainActivity.bridgeDispatchDashboardAdminCall(hostWebView) { bridgeAdminFetchChapterNotes(classId, subjectId, chapterId, callbackId) }
        @JavascriptInterface
        fun adminSaveChapterNotes(payloadJson: String?, callbackId: String?) =
            this@MainActivity.bridgeConfirmAdminSaveChapterNotes(hostWebView, payloadJson, callbackId)
        @JavascriptInterface
        fun adminFetchContentStatus(classId: String?, subjectId: String?, chapterId: Int, callbackId: String?) =
            this@MainActivity.bridgeDispatchDashboardAdminCall(hostWebView) { bridgeAdminFetchContentStatus(classId, subjectId, chapterId, callbackId) }
        @JavascriptInterface
        fun adminUpdateContentStatus(classId: String?, subjectId: String?, chapterId: Int, newStatus: String?, publishAt: String?, callbackId: String?) =
            this@MainActivity.bridgeRunVerifiedAdminAction(
                hostWebView = hostWebView,
                confirmTitle = "Update Content Status",
                confirmMessage = "Publish/unpublish this chapter for all students?",
                positiveLabel = "Update"
            ) {
                bridgeAdminUpdateContentStatus(classId, subjectId, chapterId, newStatus, publishAt, callbackId)
            }
    }

    companion object {
        const val ACTION_TRIGGER_TUTOR_OCR = "com.abhyasos.prep.action.TRIGGER_TUTOR_OCR"
        const val ACTION_SELECT_SCREEN_AREA = "com.abhyasos.prep.action.SELECT_SCREEN_AREA"
        private const val KEY_RENDERER_RECOVERY_ATTEMPTS = "renderer_recovery_attempts"
        const val KEY_ACTIVE_TAB_ID = "active_tab_id"
        const val KEY_NOTES_LEVEL = "notes_level"
        internal const val MAX_DIAGRAM_IMAGE_BYTES = 8 * 1024 * 1024
    }
}
