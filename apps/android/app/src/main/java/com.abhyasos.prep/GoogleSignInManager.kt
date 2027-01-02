package com.abhyasos.prep

import android.content.Context
import android.util.Log
import android.widget.CheckBox
import android.widget.LinearLayout
import androidx.activity.ComponentActivity
import androidx.appcompat.app.AlertDialog
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.FirebaseException
import com.google.firebase.auth.EmailAuthProvider
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.PhoneAuthCredential
import com.google.firebase.auth.PhoneAuthOptions
import com.google.firebase.auth.PhoneAuthProvider
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.cancellation.CancellationException

/**
 * Native Google Sign-In for the Personal Cloud Vault identity, synced with the
 * web view Firebase login (same Firebase project + web OAuth client from
 * firebase-applet-config.json, injected as BuildConfig fields at build time).
 *
 * Flow: Credential Manager picks a Google account and returns a Google ID token
 * for the web OAuth client -> the ID token is exchanged with Firebase Identity
 * Toolkit (accounts:signInWithIdp) for a Firebase session (id/refresh tokens).
 * This intentionally avoids the Firebase Android SDK + google-services.json so
 * the build never depends on a config file that is not committed to the repo.
 *
 * Students may also continue with the existing zero-login device identity;
 * Google sign-in is an optional linked account on top of it.
 */
object GoogleSignInManager {

    private const val TAG = "GoogleSignIn"

    internal val callbackScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    /**
     * Thrown when the user dismisses the Google account picker / Credential Manager
     * flow instead of choosing an account. Callers must treat this as a silent
     * cancellation (no error toast), never as a sign-in failure.
     */
    internal class UserCancelledException : Exception("User cancelled Google sign-in")

    internal fun markRoleSynced(uid: String) {
        lastRoleSyncUid = uid
        lastRoleSyncMs = System.currentTimeMillis()
    }

    @Volatile
    private var pendingPhoneVerificationId: String? = null

    @Volatile
    private var pendingPhoneResendToken: PhoneAuthProvider.ForceResendingToken? = null

    @Volatile
    private var pendingPhoneTargetNumber: String? = null

    data class GoogleUser(
        val uid: String,
        val email: String,
        val displayName: String,
        val photoUrl: String,
        val phoneNumber: String = ""
    )

    private const val PREF_GOOGLE_PHONE = "google_auth_phone"
    private const val ROLE_SYNC_TTL_MS = 60_000L
    /**
     * Canonical user roles shared across Android, the web portal, and the PHP website.
     * `super_admin` is the top-level role (matches PHP `role_permissions`). `owner` is kept
     * as a legacy alias in sanitizeUserRole() so existing cached/Firestore roles keep working.
     */
    private val STANDARD_ROLES = setOf("super_admin", "admin", "tutor", "mentor", "tester", "topper", "student")

    @Volatile
    private var lastRoleSyncUid: String = ""

    @Volatile
    private var lastRoleSyncMs: Long = 0L

    @Volatile
    private var roleSyncInFlight: Boolean = false

    fun sanitizeUserRole(rawRole: String?): String {
        val clean = rawRole?.trim()?.lowercase().orEmpty()
        return when {
            clean == "owner" -> "super_admin" // legacy alias: Android's owner == PHP's super_admin
            clean in STANDARD_ROLES -> clean
            clean.startsWith("custom:") && clean.length in 8..48 -> clean
            else -> "student"
        }
    }

    fun setCachedUserRole(context: Context, uid: String, role: String?) {
        val cleanUid = uid.trim()
        if (cleanUid.isBlank()) return
        EncryptedAuthPrefs.saveCachedUserRole(context, cleanUid, sanitizeUserRole(role))
    }

    private fun getCachedUserRole(context: Context, uid: String): String {
        val raw = EncryptedAuthPrefs.getCachedUserRole(context, uid)
        return if (raw.isBlank()) "" else sanitizeUserRole(raw)
    }

    internal fun decodeIdTokenPayload(idToken: String): JSONObject? {
        val parts = idToken.trim().split(".")
        if (parts.size != 3) return null
        return runCatching {
            val decoded = android.util.Base64.decode(
                parts[1],
                android.util.Base64.URL_SAFE or android.util.Base64.NO_WRAP or android.util.Base64.NO_PADDING
            )
            JSONObject(String(decoded, Charsets.UTF_8))
        }.getOrNull()
    }

    internal fun isIdTokenEmailVerified(idToken: String?): Boolean {
        val raw = idToken?.trim().orEmpty()
        if (raw.isBlank()) return false
        val payload = decodeIdTokenPayload(raw) ?: return false
        val expSec = payload.optLong("exp", 0L)
        if (expSec > 0L && expSec * 1000L <= System.currentTimeMillis()) return false
        return payload.optBoolean("email_verified", false)
    }

    fun getResolvedUserRole(context: Context): String {
        val user = currentUser(context) ?: return "student"
        val cached = getCachedUserRole(context, user.uid)
        val email = user.email.trim().lowercase()
        val storedToken = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_ID_TOKEN)
        val verified = isIdTokenEmailVerified(storedToken)
        val isAllowlistedAdmin = verified && email.isNotBlank() && adminEmails().contains(email)
        return when {
            verified && cached == "super_admin" -> "super_admin"
            isAllowlistedAdmin -> "admin"
            cached == "admin" && !verified -> "student"
            cached.isNotBlank() -> cached
            else -> "student"
        }
    }

    private fun maybeScheduleSilentRoleSync(context: Context, user: GoogleUser) {
        val appCtx = context.applicationContext
        val now = System.currentTimeMillis()
        if (roleSyncInFlight) return
        if (user.uid == lastRoleSyncUid && (now - lastRoleSyncMs) < ROLE_SYNC_TTL_MS) return
        roleSyncInFlight = true
        lastRoleSyncUid = user.uid
        lastRoleSyncMs = now
        // WeakReference: the portal WebViews snapshot role state via
        // getGoogleAuthStateJson() on render, so a role that resolves
        // asynchronously here (cached Firestore role) must be pushed back
        // with onNativeGoogleAuthResult or the already-rendered dashboard
        // keeps showing the Student front page until the next re-render.
        val activityRef = java.lang.ref.WeakReference(context)
        val roleBefore = getResolvedUserRole(appCtx) + "|" + isAdmin(appCtx)
        callbackScope.launch(Dispatchers.IO) {
            try {
                syncUserRoleFromFirestore(appCtx)
            } finally {
                roleSyncInFlight = false
            }
            val roleAfter = getResolvedUserRole(appCtx) + "|" + isAdmin(appCtx)
            if (roleAfter == roleBefore) return@launch
            val activity = activityRef.get() as? MainActivity ?: return@launch
            activity.runOnUiThread {
                if (!activity.isFinishing && !activity.isDestroyed) {
                    val payload = authStateJson(activity)
                    activity.pushNativeStateToWebViews()
                    activity.broadcastJsEvent(
                        "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${JSONObject.quote(payload)});"
                    )
                }
            }
        }
    }

    suspend fun syncUserRoleFromFirestore(context: Context): String? = withContext(Dispatchers.IO) {
        val appCtx = context.applicationContext
        val user = currentUser(appCtx) ?: return@withContext null
        val idToken = ensureFreshIdToken(appCtx) ?: return@withContext null
        val (exists, fetched) = GoogleSignInRestHelpers.fetchUserDocStatusBestEffort(user.uid, idToken)
        if (!exists) {
            val isAdm = user.email.isNotBlank() && adminEmails().any { it.equals(user.email, ignoreCase = true) }
            GoogleSignInRestHelpers.upsertUserDocBestEffort(appCtx, user.uid, user.email, user.displayName, user.phoneNumber, isAdm, idToken)
            val (_, refetched) = GoogleSignInRestHelpers.fetchUserDocStatusBestEffort(user.uid, idToken)
            if (!refetched.isNullOrBlank()) {
                setCachedUserRole(appCtx, user.uid, refetched)
                return@withContext getResolvedUserRole(appCtx)
            }
        } else if (!fetched.isNullOrBlank()) {
            setCachedUserRole(appCtx, user.uid, fetched)
            return@withContext getResolvedUserRole(appCtx)
        }
        null
    }

    fun isConfigured(): Boolean =
        BuildConfig.GOOGLE_OAUTH_CLIENT_ID.isNotBlank() && BuildConfig.FIREBASE_API_KEY.isNotBlank()

    fun currentUser(context: Context): GoogleUser? {
        val uid = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_UID).trim()
        if (uid.isBlank()) return null
        return GoogleUser(
            uid = uid,
            email = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_EMAIL),
            displayName = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_DISPLAY_NAME),
            photoUrl = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_PHOTO_URL),
            phoneNumber = EncryptedAuthPrefs.getString(context, PREF_GOOGLE_PHONE)
        )
    }

    fun authStateJson(context: Context): String {
        val user = currentUser(context)
        if (user != null) {
            maybeScheduleSilentRoleSync(context, user)
        }
        val fu = if (isSdkReady()) FirebaseAuth.getInstance().currentUser else null
        val providers = fu?.providerData
            ?.mapNotNull { it.providerId }
            ?.filter { it != "firebase" && it.isNotBlank() }
            ?.distinct()
            ?: emptyList()
        val sdkPhone = fu?.phoneNumber?.takeIf { it.isNotBlank() }
            ?: fu?.providerData?.firstOrNull { it.providerId == "phone" }?.phoneNumber
            ?: ""
        val phoneNumber = sdkPhone.ifBlank { user?.phoneNumber.orEmpty() }
        val resolvedRole = getResolvedUserRole(context)
        val admin = isAdmin(context)
        return JSONObject().apply {
            put("configured", isConfigured())
            put("signedIn", user != null)
            put("guestMode", user == null && AppPreferences.isPortalGuestModeActive(context))
            put("isAdmin", admin)
            put("role", resolvedRole)
            put("providers", org.json.JSONArray(providers))
            put("hasGoogle", providers.contains("google.com"))
            put("hasPassword", providers.contains("password"))
            put("hasPhone", providers.contains("phone") || phoneNumber.isNotBlank())
            put("phoneNumber", phoneNumber)
            put("recentEmail", AppPreferences.getRecentLoginEmail(context))
            put("recentName", AppPreferences.getRecentLoginName(context))
            put("recentProvider", AppPreferences.getRecentLoginProvider(context))
            put("consentAccepted", AppPreferences.isPolicyConsentAccepted(context))
            if (user != null) {
                put("uid", user.uid)
                put("email", user.email)
                put("displayName", user.displayName)
                put("photoUrl", user.photoUrl)
            }
        }.toString()
    }

    private val FALLBACK_ADMIN_EMAILS = listOf(
        "tanveeralam.lab@gmail.com",
        "tanveer25022@gmail.com",
        "admin.abhyasos@gmail.com"
    )

    fun adminEmails(): List<String> {
        val raw = BuildConfig.ADMIN_EMAILS.trim()
        val parsed = if (raw.isBlank()) {
            FALLBACK_ADMIN_EMAILS
        } else {
            raw.split(',', ' ', '\n', ';')
                .map { it.trim().lowercase() }
                .filter { it.isNotBlank() }
        }
        return parsed.ifEmpty { FALLBACK_ADMIN_EMAILS }
    }

    fun isAdmin(context: Context): Boolean {
        val user = currentUser(context) ?: return false
        val idToken = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_ID_TOKEN)
        if (!isIdTokenEmailVerified(idToken)) return false
        val tokenEmail = decodeIdTokenPayload(idToken)?.optString("email", "").orEmpty().trim().lowercase()
        val email = tokenEmail.ifBlank { user.email.trim().lowercase() }
        if (email.isNotBlank() && adminEmails().contains(email)) return true
        val cachedRole = getCachedUserRole(context, user.uid)
        return cachedRole == "admin" || cachedRole == "super_admin"
    }

    suspend fun signInWithEmailPassword(
        context: Context,
        email: String,
        password: String
    ): Result<GoogleUser> = emailPasswordAuth(context, signUp = false, email, password)

    suspend fun signUpWithEmailPassword(
        context: Context,
        email: String,
        password: String
    ): Result<GoogleUser> = emailPasswordAuth(context, signUp = true, email, password)

    suspend fun sendPasswordResetEmail(context: Context, email: String): Result<Unit> {
        val cleanEmail = email.trim().lowercase()
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
            return Result.failure(IllegalStateException("Please enter a valid email address."))
        }
        if (!isConfigured()) {
            return Result.failure(
                IllegalStateException("Email sign-in is not configured in this build.")
            )
        }
        return try {
            if (isSdkReady()) {
                FirebaseAuth.getInstance().sendPasswordResetEmail(cleanEmail).await()
            } else {
                withContext(Dispatchers.IO) {
                    val endpoint =
                        "https://identitytoolkit.googleapis.com/v1/accounts:sendOauthResetEmail?key=${BuildConfig.FIREBASE_API_KEY}"
                    val body = JSONObject().apply {
                        put("requestType", "PASSWORD_RESET")
                        put("email", cleanEmail)
                    }.toString()
                    GoogleSignInRestHelpers.postJson(endpoint, body)
                }
            }
            Result.success(Unit)
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Password reset email failed", ex)
            Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex)))
        }
    }

    private suspend fun emailPasswordAuth(
        context: Context,
        signUp: Boolean,
        email: String,
        password: String
    ): Result<GoogleUser> {
        val cleanEmail = email.trim().lowercase()
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
            return Result.failure(IllegalStateException("Please enter a valid email address."))
        }
        if (signUp && password.length < 6) {
            return Result.failure(
                IllegalStateException("Password is too weak — use at least 6 characters.")
            )
        }
        if (!isConfigured()) {
            return Result.failure(
                IllegalStateException("Email sign-in is not configured in this build.")
            )
        }
        return try {
            val user = if (isSdkReady()) {
                val auth = FirebaseAuth.getInstance()
                val res = if (signUp) {
                    auth.createUserWithEmailAndPassword(cleanEmail, password).await()
                } else {
                    auth.signInWithEmailAndPassword(cleanEmail, password).await()
                }
                val fu = res.user ?: throw IllegalStateException("Email sign-in returned no user.")
                saveFirebaseSdkSession(context, fu)
            } else {
                withContext(Dispatchers.IO) {
                    val endpoint = if (signUp) {
                        "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${BuildConfig.FIREBASE_API_KEY}"
                    } else {
                        "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${BuildConfig.FIREBASE_API_KEY}"
                    }
                    val body = JSONObject().apply {
                        put("email", cleanEmail)
                        put("password", password)
                        put("returnSecureToken", true)
                    }.toString()
                    val json = GoogleSignInRestHelpers.postJson(endpoint, body)
                    val uid = json.optString("localId").trim()
                    if (uid.isBlank()) {
                        throw IllegalStateException(GoogleSignInRestHelpers.errorMessage(json, "Email sign-in returned no user id."))
                    }
                    GoogleSignInRestHelpers.saveTokens(context, json)
                    val existingName = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_DISPLAY_NAME)
                    val resolvedName = json.optString("displayName").trim().ifBlank { existingName }
                    val resolvedEmail = json.optString("email").trim().ifBlank { cleanEmail }
                    EncryptedAuthPrefs.edit(context)
                        .putString(AppPreferences.KEY_GOOGLE_UID, uid)
                        .putString(AppPreferences.KEY_GOOGLE_EMAIL, resolvedEmail)
                        .putString(AppPreferences.KEY_GOOGLE_DISPLAY_NAME, resolvedName)
                        .putString(AppPreferences.KEY_GOOGLE_PHOTO_URL, "")
                        .apply()
                    AppPreferences.saveRecentLoginIdentity(context, resolvedEmail, resolvedName, "password")
                    AppPreferences.setPolicyConsentAccepted(context, true)
                    AppPreferences.setPortalGuestModeActive(context, false)
                    val idToken = json.optString("idToken").trim()
                    if (idToken.isNotBlank()) {
                        val appCtx = context.applicationContext
                        val isAdm = resolvedEmail.isNotBlank() && adminEmails().any { it.equals(resolvedEmail, ignoreCase = true) }
                        markRoleSynced(uid)
                        callbackScope.launch(Dispatchers.IO) {
                            GoogleSignInRestHelpers.upsertUserDocBestEffort(appCtx, uid, resolvedEmail, resolvedName, "", isAdm, idToken)
                        }
                    }
                    GoogleUser(uid, resolvedEmail, resolvedName, "")
                }
            }
            Result.success(user)
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, if (signUp) "Email sign-up failed" else "Email sign-in failed", ex)
            Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex)))
        }
    }

    suspend fun confirmPolicyConsent(
        activity: ComponentActivity,
        isEnglish: Boolean = true,
    ): Boolean = withContext(Dispatchers.Main) {
        if (AppPreferences.isPolicyConsentAccepted(activity)) return@withContext true
        if (activity.isFinishing || activity.isDestroyed) return@withContext false
        suspendCancellableCoroutine { cont ->
            val pad = (20 * activity.resources.displayMetrics.density).toInt()
            val check = CheckBox(activity).apply {
                text = if (isEnglish) {
                    "I agree to the Privacy Policy & Terms of Use"
                } else {
                    "मैं गोपनीयता नीति और उपयोग की शर्तों से सहमत हूँ"
                }
                contentDescription = text
            }
            val box = LinearLayout(activity).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(pad, pad / 2, pad, 0)
                addView(check)
            }
            var settled = false
            val dialog = MaterialAlertDialogBuilder(activity)
                .setTitle(if (isEnglish) "Privacy & Terms" else "गोपनीयता व शर्तें")
                .setView(box)
                .setNegativeButton(if (isEnglish) "Cancel" else "रद्द करें") { _, _ ->
                    if (!settled) {
                        settled = true
                        cont.resume(false)
                    }
                }
                .setPositiveButton(if (isEnglish) "Continue" else "जारी रखें") { _, _ ->
                    AppPreferences.setPolicyConsentAccepted(activity, true)
                    if (!settled) {
                        settled = true
                        cont.resume(true)
                    }
                }
                .setOnCancelListener {
                    if (!settled) {
                        settled = true
                        cont.resume(false)
                    }
                }
                .create()
            dialog.setOnShowListener {
                val posBtn = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                posBtn?.isEnabled = false
                check.setOnCheckedChangeListener { _, isChecked ->
                    posBtn?.isEnabled = isChecked
                }
            }
            dialog.show()
            cont.invokeOnCancellation {
                if (dialog.isShowing) dialog.dismiss()
            }
        }
    }

    suspend fun signIn(activity: ComponentActivity): Result<GoogleUser> {
        if (!isConfigured()) {
            return Result.failure(
                IllegalStateException("Google sign-in is not configured in this build.")
            )
        }
        val googleIdToken = try {
            requestGoogleIdToken(activity, filterByAuthorizedAccounts = false, autoSelect = false)
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: GetCredentialCancellationException) {
            // User dismissed the account picker — silent cancellation, not an error.
            return Result.failure(UserCancelledException())
        } catch (ex: GetCredentialException) {
            Log.e(TAG, "Google credential request failed", ex)
            return Result.failure(ex)
        } catch (ex: Exception) {
            Log.e(TAG, "Google sign-in failed", ex)
            return Result.failure(ex)
        }
        return exchangeGoogleCredentialToken(activity, googleIdToken)
    }

    /**
     * Checks Google accounts saved on this device on app open and surfaces the native
     * Credential Manager One-Tap chooser (authorized accounts first, then all Google IDs).
     */
    suspend fun autoPromptOneTap(activity: ComponentActivity): Result<GoogleUser> {
        if (!isConfigured() || currentUser(activity) != null) {
            return Result.failure(IllegalStateException("One-Tap skipped"))
        }
        val googleIdToken = try {
            requestGoogleIdToken(activity, filterByAuthorizedAccounts = true, autoSelect = false)
        } catch (ex: CancellationException) {
            throw ex
        } catch (_: NoCredentialException) {
            try {
                requestGoogleIdToken(activity, filterByAuthorizedAccounts = false, autoSelect = false)
            } catch (ex2: CancellationException) {
                throw ex2
            } catch (ex2: Exception) {
                return Result.failure(ex2)
            }
        } catch (ex: GetCredentialCancellationException) {
            // User dismissed the account picker — silent cancellation.
            return Result.failure(UserCancelledException())
        } catch (ex: Exception) {
            return Result.failure(ex)
        }
        return exchangeGoogleCredentialToken(activity, googleIdToken)
    }

    private suspend fun requestGoogleIdToken(
        activity: ComponentActivity,
        filterByAuthorizedAccounts: Boolean,
        autoSelect: Boolean,
    ): String {
        val option = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(filterByAuthorizedAccounts)
            .setAutoSelectEnabled(autoSelect)
            .setServerClientId(BuildConfig.GOOGLE_OAUTH_CLIENT_ID)
            .build()
        val request = GetCredentialRequest.Builder()
            .addCredentialOption(option)
            .build()
        val result = CredentialManager.create(activity).getCredential(activity, request)
        val credential = result.credential
        return if (credential is CustomCredential &&
            credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
        ) {
            GoogleIdTokenCredential.createFrom(credential.data).idToken
        } else {
            throw IllegalStateException("Unexpected credential type: ${credential.type}")
        }
    }

    private suspend fun exchangeGoogleCredentialToken(
        activity: ComponentActivity,
        googleIdToken: String,
    ): Result<GoogleUser> {
        return try {
            val user = if (isSdkReady()) {
                val cred = GoogleAuthProvider.getCredential(googleIdToken, null)
                val res = FirebaseAuth.getInstance().signInWithCredential(cred).await()
                val fu = res.user ?: throw IllegalStateException("Google sign-in returned no user.")
                saveFirebaseSdkSession(activity, fu)
            } else {
                withContext(Dispatchers.IO) { GoogleSignInRestHelpers.exchangeGoogleIdToken(activity, googleIdToken) }
            }
            Result.success(user)
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Firebase token exchange failed", ex)
            Result.failure(ex)
        }
    }

    private fun isSdkReady(): Boolean = try {
        FirebaseAuth.getInstance()
        true
    } catch (_: Exception) {
        false
    }

    private suspend fun saveFirebaseSdkSession(context: Context, fu: FirebaseUser): GoogleUser {
        val tokenResult = fu.getIdToken(false).await()
        // Note: FirebaseUser.refreshToken is not public SDK API — the SDK persists
        // its own session internally; ensureFreshIdToken() pulls fresh ID tokens
        // from the SDK session when available.
        val resolvedName = fu.displayName?.trim().orEmpty().ifBlank {
            EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_DISPLAY_NAME)
        }
        val resolvedEmail = fu.email?.trim().orEmpty().ifBlank {
            EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_EMAIL)
        }
        val resolvedPhone = fu.phoneNumber?.trim().orEmpty().ifBlank {
            fu.providerData.firstOrNull { it.providerId == "phone" }?.phoneNumber?.trim().orEmpty()
        }.ifBlank {
            EncryptedAuthPrefs.getString(context, PREF_GOOGLE_PHONE)
        }
        val photoUrl = fu.photoUrl?.toString().orEmpty()
        // Auth tokens + profile + phone number go into EncryptedSharedPreferences (Keystore-backed).
        EncryptedAuthPrefs.edit(context)
            .putString(AppPreferences.KEY_GOOGLE_UID, fu.uid)
            .putString(AppPreferences.KEY_GOOGLE_EMAIL, resolvedEmail)
            .putString(AppPreferences.KEY_GOOGLE_DISPLAY_NAME, resolvedName)
            .putString(AppPreferences.KEY_GOOGLE_PHOTO_URL, photoUrl)
            .putString(AppPreferences.KEY_GOOGLE_ID_TOKEN, tokenResult.token.orEmpty())
            .putString(PREF_GOOGLE_PHONE, resolvedPhone)
            .putLong(
                AppPreferences.KEY_GOOGLE_EXPIRY_MS,
                tokenResult.expirationTimestamp
                    ?: (System.currentTimeMillis() + 3600_000L)
            )
            .apply()
        val curStudentName = AppPreferences.prefs(context).getString(AppPreferences.KEY_STUDENT_NAME, "").orEmpty().trim()
        if (resolvedName.isNotBlank() && (curStudentName.isBlank() || curStudentName.equals("Student", ignoreCase = true) || curStudentName.equals("Tanveer", ignoreCase = true))) {
            AppPreferences.prefs(context).edit()
                .putString(AppPreferences.KEY_STUDENT_NAME, resolvedName.take(48))
                .apply()
        }
        val primaryProvider = fu.providerData
            .mapNotNull { it.providerId }
            .firstOrNull { it != "firebase" && it.isNotBlank() }
            ?: if (resolvedEmail.isNotBlank()) "google.com" else "phone"
        AppPreferences.saveRecentLoginIdentity(
            context = context,
            identifier = resolvedEmail.ifBlank { resolvedPhone },
            displayName = resolvedName,
            provider = primaryProvider
        )
        AppPreferences.setPolicyConsentAccepted(context, true)
        AppPreferences.setPortalGuestModeActive(context, false)
        val idToken = tokenResult.token.orEmpty()
        if (idToken.isNotBlank()) {
            val appCtx = context.applicationContext
            val isAdm = resolvedEmail.isNotBlank() && adminEmails().any { it.equals(resolvedEmail, ignoreCase = true) }
            lastRoleSyncUid = fu.uid
            lastRoleSyncMs = System.currentTimeMillis()
            callbackScope.launch(Dispatchers.IO) {
                GoogleSignInRestHelpers.upsertUserDocBestEffort(appCtx, fu.uid, resolvedEmail, resolvedName, resolvedPhone, isAdm, idToken)
            }
        }
        return GoogleUser(fu.uid, resolvedEmail, resolvedName, photoUrl, resolvedPhone)
    }

    private suspend fun signInWithPhoneCredential(
        context: Context,
        credential: PhoneAuthCredential
    ): GoogleUser {
        val fu = FirebaseAuth.getInstance().signInWithCredential(credential).await().user
            ?: throw IllegalStateException("Phone sign-in failed.")
        pendingPhoneVerificationId = null
        pendingPhoneResendToken = null
        return saveFirebaseSdkSession(context, fu)
    }

    private fun normalizePhone(raw: String): String? {
        val cleaned = raw.trim()
            .replace(" ", "")
            .replace("-", "")
            .replace("(", "")
            .replace(")", "")
        if (cleaned.startsWith("+")) {
            val digits = cleaned.drop(1)
            return if (digits.length in 8..15 && digits.all { it.isDigit() }) "+$digits" else null
        }
        if (!cleaned.all { it.isDigit() }) return null
        return when {
            cleaned.length == 10 -> "+91$cleaned"
            cleaned.length == 12 && cleaned.startsWith("91") -> "+$cleaned"
            cleaned.length in 11..15 -> "+$cleaned"
            else -> null
        }
    }

    suspend fun sendPhoneVerificationCode(
        activity: ComponentActivity,
        phoneRaw: String
    ): Result<Unit> {
        val phone = normalizePhone(phoneRaw)
            ?: return Result.failure(
                IllegalStateException("Enter a valid mobile number (e.g., +91 98765 43210).")
            )
        if (!isSdkReady()) {
            return Result.failure(
                IllegalStateException("Phone login is not configured in this build.")
            )
        }
        return suspendCancellableCoroutine { cont ->
            val callbacks = object : PhoneAuthProvider.OnVerificationStateChangedCallbacks() {
                override fun onVerificationCompleted(credential: PhoneAuthCredential) {
                    callbackScope.launch {
                        if (!cont.isActive) return@launch
                        runCatching { signInWithPhoneCredential(activity, credential) }
                            .fold(
                                onSuccess = { if (cont.isActive) cont.resume(Result.success(Unit)) },
                                onFailure = { ex ->
                                    if (cont.isActive) {
                                        cont.resume(
                                            Result.failure(
                                                IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex))
                                            )
                                        )
                                    }
                                }
                            )
                    }
                }

                override fun onVerificationFailed(ex: FirebaseException) {
                    if (cont.isActive) {
                        cont.resume(
                            Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex)))
                        )
                    }
                }

                override fun onCodeSent(
                    verificationId: String,
                    token: PhoneAuthProvider.ForceResendingToken
                ) {
                    pendingPhoneVerificationId = verificationId
                    pendingPhoneResendToken = token
                    if (cont.isActive) cont.resume(Result.success(Unit))
                }
            }
            try {
                val options = PhoneAuthOptions.newBuilder(FirebaseAuth.getInstance())
                    .setPhoneNumber(phone)
                    .setTimeout(60L, TimeUnit.SECONDS)
                    .setActivity(activity)
                    .setCallbacks(callbacks)
                    .build()
                PhoneAuthProvider.verifyPhoneNumber(options)
            } catch (ex: Exception) {
                if (cont.isActive) {
                    cont.resume(Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex))))
                }
            }
        }
    }

    suspend fun verifyPhoneCode(context: Context, code: String): Result<GoogleUser> {
        val verificationId = pendingPhoneVerificationId
            ?: return Result.failure(
                IllegalStateException("OTP session expired. Please request a new OTP.")
            )
        val cleanCode = code.trim()
        if (cleanCode.length < 4) {
            return Result.failure(IllegalStateException("Enter a valid OTP."))
        }
        return try {
            val credential = PhoneAuthProvider.getCredential(verificationId, cleanCode)
            Result.success(signInWithPhoneCredential(context, credential))
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Phone OTP verify failed", ex)
            Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex)))
        }
    }

    suspend fun linkEmailPassword(
        context: Context,
        email: String,
        password: String
    ): Result<GoogleUser> {
        val cleanEmail = email.trim().lowercase()
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
            return Result.failure(IllegalStateException("Enter a valid email address."))
        }
        if (password.length < 6) {
            return Result.failure(IllegalStateException("Password kam se kam 6 akshar ka hona chahiye."))
        }
        if (!isSdkReady()) {
            return Result.failure(IllegalStateException("Firebase Auth SDK is not ready."))
        }
        val fu = FirebaseAuth.getInstance().currentUser
            ?: return Result.failure(IllegalStateException("Please sign in first."))
        return try {
            val cred = EmailAuthProvider.getCredential(cleanEmail, password)
            val res = fu.linkWithCredential(cred).await()
            val updated = res.user ?: fu
            Result.success(saveFirebaseSdkSession(context, updated))
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Link email/password failed", ex)
            Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex)))
        }
    }

    suspend fun updatePassword(newPassword: String): Result<Unit> {
        if (newPassword.length < 6) {
            return Result.failure(IllegalStateException("Password kam se kam 6 akshar ka hona chahiye."))
        }
        if (!isSdkReady()) {
            return Result.failure(IllegalStateException("Firebase Auth SDK is not ready."))
        }
        val fu = FirebaseAuth.getInstance().currentUser
            ?: return Result.failure(IllegalStateException("Please sign in first."))
        return try {
            fu.updatePassword(newPassword).await()
            Result.success(Unit)
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Update password failed", ex)
            Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex)))
        }
    }

    suspend fun sendPhoneLinkCode(
        activity: ComponentActivity,
        phoneRaw: String,
        onAutoVerified: (Result<GoogleUser>) -> Unit,
        onCodeSent: () -> Unit,
        onFailed: (String) -> Unit
    ) {
        if (!isSdkReady() || FirebaseAuth.getInstance().currentUser == null) {
            onFailed("Please sign in first.")
            return
        }
        val phone = normalizePhone(phoneRaw)
        if (phone == null) {
            onFailed("Enter a valid 10-digit mobile number (e.g., 9876543210 or +919876543210).")
            return
        }
        val callbacks = object : PhoneAuthProvider.OnVerificationStateChangedCallbacks() {
            override fun onVerificationCompleted(credential: PhoneAuthCredential) {
                callbackScope.launch {
                    val result = try {
                        val fu = FirebaseAuth.getInstance().currentUser
                            ?: throw IllegalStateException("Please sign in first.")
                        val res = fu.linkWithCredential(credential).await()
                        Result.success(saveFirebaseSdkSession(activity, res.user ?: fu))
                    } catch (ex: CancellationException) {
                        throw ex
                    } catch (ex: Exception) {
                        Log.e(TAG, "Auto phone link failed", ex)
                        Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex)))
                    }
                    onAutoVerified(result)
                }
            }

            override fun onVerificationFailed(ex: FirebaseException) {
                Log.e(TAG, "Phone link verification failed", ex)
                onFailed(GoogleSignInRestHelpers.friendlyAuthError(ex))
            }

            override fun onCodeSent(
                verificationId: String,
                token: PhoneAuthProvider.ForceResendingToken
            ) {
                pendingPhoneVerificationId = verificationId
                pendingPhoneResendToken = token
                pendingPhoneTargetNumber = phone
                onCodeSent()
            }
        }
        try {
            val builder = PhoneAuthOptions.newBuilder(FirebaseAuth.getInstance())
                .setPhoneNumber(phone)
                .setTimeout(60L, TimeUnit.SECONDS)
                .setActivity(activity)
                .setCallbacks(callbacks)
            if (pendingPhoneTargetNumber == phone) {
                pendingPhoneResendToken?.let { builder.setForceResendingToken(it) }
            }
            PhoneAuthProvider.verifyPhoneNumber(builder.build())
        } catch (ex: Exception) {
            Log.e(TAG, "verifyPhoneNumber threw synchronously", ex)
            onFailed(GoogleSignInRestHelpers.friendlyAuthError(ex))
        }
    }

    suspend fun verifyPhoneLinkCode(context: Context, code: String): Result<GoogleUser> {
        val verificationId = pendingPhoneVerificationId
            ?: return Result.failure(
                IllegalStateException("OTP session expired. Please request a new OTP.")
            )
        val cleanCode = code.trim()
        if (cleanCode.length < 4) {
            return Result.failure(IllegalStateException("Enter a valid OTP."))
        }
        if (!isSdkReady()) {
            return Result.failure(IllegalStateException("Firebase Auth SDK is not ready."))
        }
        val fu = FirebaseAuth.getInstance().currentUser
            ?: return Result.failure(IllegalStateException("Please sign in first."))
        return try {
            val credential = PhoneAuthProvider.getCredential(verificationId, cleanCode)
            val res = fu.linkWithCredential(credential).await()
            Result.success(saveFirebaseSdkSession(context, res.user ?: fu))
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Phone OTP link verify failed", ex)
            Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex)))
        }
    }

    suspend fun unlinkProvider(context: Context, providerId: String): Result<GoogleUser> {
        if (!isSdkReady()) {
            return Result.failure(IllegalStateException("Firebase Auth SDK is not ready."))
        }
        val fu = FirebaseAuth.getInstance().currentUser
            ?: return Result.failure(IllegalStateException("Please sign in first."))
        return try {
            val res = fu.unlink(providerId).await()
            Result.success(saveFirebaseSdkSession(context, res.user ?: fu))
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Unlink provider $providerId failed", ex)
            Result.failure(IllegalStateException(GoogleSignInRestHelpers.friendlyAuthError(ex)))
        }
    }

    suspend fun signOut(context: Context) {
        try { FirebaseAuth.getInstance().signOut() } catch (_: Exception) { }
        pendingPhoneVerificationId = null
        pendingPhoneResendToken = null
        pendingPhoneTargetNumber = null
        try {
            CredentialManager.create(context).clearCredentialState(ClearCredentialStateRequest())
        } catch (ex: CancellationException) {
            throw ex
        } catch (_: Exception) {
            // Clearing Play-services credential state is best-effort; local session
            // cleanup below is the source of truth for the signed-out UI state.
        }
        // Clear auth tokens/profile from both EncryptedSharedPreferences and legacy
        // plaintext prefs (completes migration cleanup on sign-out).
        // NOTE: Study progress data (bookmarks, completed chapters, analytics, revision,
        // saved questions) is intentionally NOT cleared here — a user signing out and
        // back in with another account should not lose their local progress.
        lastRoleSyncUid = ""
        lastRoleSyncMs = 0L
        EncryptedAuthPrefs.clearAuthKeys(context)
        AppPreferences.clearRecentLoginIdentity(context)
        AppPreferences.setPortalGuestModeActive(context, false)
        AppPreferences.prefs(context).edit()
            .remove(PREF_GOOGLE_PHONE)
            .apply()
    }

    /**
     * Returns a Firebase ID token that is valid for at least ~60 more seconds,
     * refreshing it via the stored refresh token when needed. Null when signed out.
     */
    suspend fun ensureFreshIdToken(context: Context): String? {
        val stored = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_ID_TOKEN)
        val expiryMs = EncryptedAuthPrefs.getLong(context, AppPreferences.KEY_GOOGLE_EXPIRY_MS)
        if (stored.isNotBlank() && expiryMs > System.currentTimeMillis() + 60_000L) return stored

        try {
            val sdkUser = try { FirebaseAuth.getInstance().currentUser } catch (_: Exception) { null }
            if (sdkUser != null) {
                val fresh = sdkUser.getIdToken(false).await()
                val freshToken = fresh.token.orEmpty()
                if (freshToken.isNotBlank()) {
                    EncryptedAuthPrefs.edit(context)
                        .putString(AppPreferences.KEY_GOOGLE_ID_TOKEN, freshToken)
                        .putLong(
                            AppPreferences.KEY_GOOGLE_EXPIRY_MS,
                            fresh.expirationTimestamp
                                ?: (System.currentTimeMillis() + 3600_000L)
                        )
                        .apply()
                    return freshToken
                }
            }
        } catch (ex: CancellationException) {
            throw ex
        } catch (_: Exception) {
            // fall through to the refresh-token REST path below
        }

        val refreshToken = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_REFRESH_TOKEN)
        if (refreshToken.isBlank() || !isConfigured()) return stored.ifBlank { null }

        return try {
            val json = withContext(Dispatchers.IO) {
                GoogleSignInRestHelpers.postForm(
                    urlStr = "https://securetoken.googleapis.com/v1/token?key=${BuildConfig.FIREBASE_API_KEY}",
                    body = "grant_type=refresh_token&refresh_token=" +
                        URLEncoder.encode(refreshToken, "UTF-8")
                )
            }
            GoogleSignInRestHelpers.saveTokens(context, json)
            EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_ID_TOKEN).ifBlank { stored }
        } catch (ex: CancellationException) {
            throw ex
        } catch (_: Exception) {
            stored.ifBlank { null }
        }
    }

    /**
     * Force-freshes the Firebase ID token from the server (ignores the ~60s
     * expiry cache), used to silently recover from a 401 on an admin endpoint.
     * Returns null only when signed out / unconfigured.
     */
    suspend fun forceRefreshIdToken(context: Context): String? {
        return try {
            val sdkUser = try { FirebaseAuth.getInstance().currentUser } catch (_: Exception) { null }
            if (sdkUser != null) {
                val fresh = sdkUser.getIdToken(true).await()
                val freshToken = fresh.token.orEmpty()
                if (freshToken.isNotBlank()) {
                    EncryptedAuthPrefs.edit(context)
                        .putString(AppPreferences.KEY_GOOGLE_ID_TOKEN, freshToken)
                        .putLong(
                            AppPreferences.KEY_GOOGLE_EXPIRY_MS,
                            fresh.expirationTimestamp
                                ?: (System.currentTimeMillis() + 3600_000L)
                        )
                        .apply()
                    return freshToken
                }
            }
            null
        } catch (_: Exception) {
            null
        }
    }
}
