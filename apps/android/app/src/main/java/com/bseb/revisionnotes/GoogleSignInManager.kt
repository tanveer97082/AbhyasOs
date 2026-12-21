package com.bseb.revisionnotes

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
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.FirebaseException
import com.google.firebase.auth.ActionCodeSettings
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
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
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

    private val callbackScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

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
    private val STANDARD_ROLES = setOf("owner", "admin", "tutor", "mentor", "tester", "topper", "student")

    @Volatile
    private var lastRoleSyncUid: String = ""

    @Volatile
    private var lastRoleSyncMs: Long = 0L

    @Volatile
    private var roleSyncInFlight: Boolean = false

    fun sanitizeUserRole(rawRole: String?): String {
        val clean = rawRole?.trim()?.lowercase().orEmpty()
        return when {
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
            verified && cached == "owner" -> "owner"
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
        val (exists, fetched) = fetchUserDocStatusBestEffort(user.uid, idToken)
        if (!exists) {
            val isAdm = user.email.isNotBlank() && adminEmails().any { it.equals(user.email, ignoreCase = true) }
            upsertUserDocBestEffort(appCtx, user.uid, user.email, user.displayName, user.phoneNumber, isAdm, idToken)
            val (_, refetched) = fetchUserDocStatusBestEffort(user.uid, idToken)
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
            put("isAdmin", admin)
            put("role", resolvedRole)
            put("providers", org.json.JSONArray(providers))
            put("hasGoogle", providers.contains("google.com"))
            put("hasPassword", providers.contains("password"))
            put("hasPhone", providers.contains("phone") || phoneNumber.isNotBlank())
            put("phoneNumber", phoneNumber)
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
        return cachedRole == "admin" || cachedRole == "owner"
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
                    postJson(endpoint, body)
                }
            }
            Result.success(Unit)
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Password reset email failed", ex)
            Result.failure(IllegalStateException(friendlyAuthError(ex)))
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
                    val json = postJson(endpoint, body)
                    val uid = json.optString("localId").trim()
                    if (uid.isBlank()) {
                        throw IllegalStateException(errorMessage(json, "Email sign-in returned no user id."))
                    }
                    saveTokens(context, json)
                    val existingName = EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_DISPLAY_NAME)
                    val resolvedName = json.optString("displayName").trim().ifBlank { existingName }
                    val resolvedEmail = json.optString("email").trim().ifBlank { cleanEmail }
                    EncryptedAuthPrefs.edit(context)
                        .putString(AppPreferences.KEY_GOOGLE_UID, uid)
                        .putString(AppPreferences.KEY_GOOGLE_EMAIL, resolvedEmail)
                        .putString(AppPreferences.KEY_GOOGLE_DISPLAY_NAME, resolvedName)
                        .putString(AppPreferences.KEY_GOOGLE_PHOTO_URL, "")
                        .apply()
                    val idToken = json.optString("idToken").trim()
                    if (idToken.isNotBlank()) {
                        val appCtx = context.applicationContext
                        val isAdm = resolvedEmail.isNotBlank() && adminEmails().any { it.equals(resolvedEmail, ignoreCase = true) }
                        lastRoleSyncUid = uid
                        lastRoleSyncMs = System.currentTimeMillis()
                        callbackScope.launch(Dispatchers.IO) {
                            upsertUserDocBestEffort(appCtx, uid, resolvedEmail, resolvedName, "", isAdm, idToken)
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
            Result.failure(IllegalStateException(friendlyAuthError(ex)))
        }
    }

    private fun friendlyAuthError(ex: Throwable): String {
        val msg = (ex.message ?: "").uppercase()
        return when {
            ex is com.google.firebase.auth.FirebaseAuthMultiFactorException ||
                msg.contains("SECOND FACTOR") ||
                msg.contains("MFA") ->
                "2-Step Verification (MFA) is active on this account. Please sign in with 'Continue with Google' or 'Email Sign-In Link'."
            msg.contains("OPERATION_NOT_ALLOWED") ->
                "Email login is not enabled yet. Enable Email/Password provider in Firebase Authentication."
            msg.contains("EMAIL_EXISTS") ->
                "This email is already registered. Please sign in instead."
            msg.contains("WEAK_PASSWORD") || msg.contains("PASSWORD_SHOULD_BE_AT_LEAST") ->
                "Password is too weak — use at least 6 characters."
            msg.contains("INVALID_LOGIN_CREDENTIALS") ||
                msg.contains("INVALID_PASSWORD") ||
                msg.contains("EMAIL_NOT_FOUND") ->
                "Incorrect email or password."
            msg.contains("USER_DISABLED") -> "This account has been disabled."
            msg.contains("TOO_MANY_ATTEMPTS") ->
                "Too many attempts. Please try again later."
            msg.contains("INVALID_EMAIL") -> "Please enter a valid email address."
            msg.contains("INVALID_PHONE_NUMBER") || msg.contains("MISSING_PHONE_NUMBER") ->
                "Sahi mobile number dalen — jaise +91 98765 43210."
            msg.contains("INVALID_VERIFICATION_CODE") || msg.contains("INVALID_CODE") ->
                "Galat OTP hai. Sahi code dalen."
            msg.contains("CODE_EXPIRED") || msg.contains("SESSION_EXPIRED") ->
                "OTP expire ho gaya hai. Dobara OTP mangao."
            msg.contains("QUOTA_EXCEEDED") ->
                "Aaj ke OTP ki limit poori ho gayi hai. Thodi der baad try karen."
            msg.contains("APP_NOT_AUTHORIZED") || msg.contains("APP_VERIFICATION") ||
                msg.contains("RECAPTCHA") || msg.contains("PLAY_INTEGRITY") ||
                msg.contains("SAFETYNET") || msg.contains("UNABLE_TO_VERIFY") ||
                msg.contains("MISSING_CLIENT_IDENTIFIER") ->
                "Phone verification fail hua (${(ex as? com.google.firebase.auth.FirebaseAuthException)?.errorCode ?: "APP_VERIFY"}). Firebase Console me SHA-1/SHA-256 ya Play Integrity check karen."
            msg.contains("BILLING_NOT_ENABLED") ->
                "Firebase project me Phone Auth SMS quota/billing limit active hai."
            else -> ex.message ?: "Authentication failed. Please try again."
        }
    }

    suspend fun confirmGuardianConsent(
        activity: ComponentActivity,
        isEnglish: Boolean = true,
    ): Boolean = withContext(Dispatchers.Main) {
        if (activity.isFinishing || activity.isDestroyed) return@withContext false
        suspendCancellableCoroutine { cont ->
            val pad = (20 * activity.resources.displayMetrics.density).toInt()
            val check = CheckBox(activity).apply {
                text = if (isEnglish) {
                    "I am 18 or older, or I have parent/guardian permission to use cloud sync"
                } else {
                    "मेरी उम्र 18 वर्ष या अधिक है, या मुझे क्लाउड सिंक उपयोग करने के लिए माता-पिता/अभिभावक की अनुमति है"
                }
            }
            val box = LinearLayout(activity).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(pad, pad / 2, pad, 0)
                addView(check)
            }
            var settled = false
            val dialog = MaterialAlertDialogBuilder(activity)
                .setTitle(if (isEnglish) "Cloud Sync Consent" else "क्लाउड सिंक सहमति")
                .setView(box)
                .setNegativeButton(if (isEnglish) "Cancel" else "रद्द करें") { _, _ ->
                    if (!settled) {
                        settled = true
                        cont.resume(false)
                    }
                }
                .setPositiveButton(if (isEnglish) "Continue with Google" else "Google से जारी रखें") { _, _ ->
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
            val option = GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(false)
                .setServerClientId(BuildConfig.GOOGLE_OAUTH_CLIENT_ID)
                .build()
            val request = GetCredentialRequest.Builder()
                .addCredentialOption(option)
                .build()
            val result = CredentialManager.create(activity).getCredential(activity, request)
            val credential = result.credential
            if (credential is CustomCredential &&
                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
            ) {
                GoogleIdTokenCredential.createFrom(credential.data).idToken
            } else {
                throw IllegalStateException("Unexpected credential type: ${credential.type}")
            }
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: GetCredentialException) {
            Log.e(TAG, "Google credential request failed", ex)
            return Result.failure(ex)
        } catch (ex: Exception) {
            Log.e(TAG, "Google sign-in failed", ex)
            return Result.failure(ex)
        }

        return try {
            val user = if (isSdkReady()) {
                val cred = GoogleAuthProvider.getCredential(googleIdToken, null)
                val res = FirebaseAuth.getInstance().signInWithCredential(cred).await()
                val fu = res.user ?: throw IllegalStateException("Google sign-in returned no user.")
                saveFirebaseSdkSession(activity, fu)
            } else {
                withContext(Dispatchers.IO) { exchangeGoogleIdToken(activity, googleIdToken) }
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
        val idToken = tokenResult.token.orEmpty()
        if (idToken.isNotBlank()) {
            val appCtx = context.applicationContext
            val isAdm = resolvedEmail.isNotBlank() && adminEmails().any { it.equals(resolvedEmail, ignoreCase = true) }
            lastRoleSyncUid = fu.uid
            lastRoleSyncMs = System.currentTimeMillis()
            callbackScope.launch(Dispatchers.IO) {
                upsertUserDocBestEffort(appCtx, fu.uid, resolvedEmail, resolvedName, resolvedPhone, isAdm, idToken)
            }
        }
        return GoogleUser(fu.uid, resolvedEmail, resolvedName, photoUrl, resolvedPhone)
    }

    private fun fetchUserDocStatusBestEffort(uid: String, idToken: String): Pair<Boolean, String?> {
        return try {
            val projectId = BuildConfig.FIREBASE_PROJECT_ID.trim()
            if (projectId.isBlank() || uid.isBlank() || idToken.isBlank()) return false to null
            val urlStr = "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents/users/$uid"
            val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                setRequestProperty("Authorization", "Bearer $idToken")
                connectTimeout = 8000
                readTimeout = 8000
            }
            try {
                val code = conn.responseCode
                if (code == 404) return false to null
                if (code !in 200..299) return true to null
                val text = conn.inputStream?.let { s ->
                    BufferedReader(InputStreamReader(s, Charsets.UTF_8)).use { it.readText() }
                }.orEmpty()
                val rawRole = JSONObject(text)
                    .optJSONObject("fields")
                    ?.optJSONObject("role")
                    ?.optString("stringValue")
                    ?.trim()
                    .orEmpty()
                true to (if (rawRole.isBlank()) null else sanitizeUserRole(rawRole))
            } finally {
                conn.disconnect()
            }
        } catch (_: Exception) {
            false to null
        }
    }

    private fun fetchUserDocRoleBestEffort(uid: String, idToken: String): String? =
        fetchUserDocStatusBestEffort(uid, idToken).second

    private fun upsertUserDocBestEffort(
        context: Context,
        uid: String,
        email: String,
        name: String,
        phone: String,
        isAdminUser: Boolean,
        idToken: String
    ) {
        try {
            val projectId = BuildConfig.FIREBASE_PROJECT_ID.trim()
            if (projectId.isBlank() || uid.isBlank() || idToken.isBlank()) return
            val (exists, existingRole) = fetchUserDocStatusBestEffort(uid, idToken)
            val tokenVerified = isIdTokenEmailVerified(idToken)
            val tokenEmail = decodeIdTokenPayload(idToken)?.optString("email", "").orEmpty().trim().lowercase()
            val effectiveEmail = tokenEmail.ifBlank { email.trim().lowercase() }.take(140)
            val resolvedRole = when {
                existingRole == "owner" -> "owner"
                isAdminUser && tokenVerified && (existingRole.isNullOrBlank() || existingRole == "student") -> "admin"
                !existingRole.isNullOrBlank() -> existingRole
                isAdminUser && tokenVerified -> "admin"
                else -> "student"
            }
            setCachedUserRole(context, uid, resolvedRole)

            if (effectiveEmail.length < 3) {
                Log.w(TAG, "Skipping users/$uid directory sync: no email claim in token (phone-only account).")
                return
            }

            val cleanName = name.trim().ifBlank { effectiveEmail.substringBefore('@') }.ifBlank { "Student" }.take(64)
            val cleanDistrict = AppPreferences.getStudentDistrict(context).trim().ifBlank { "Patna" }.take(48)
            val docName = "projects/$projectId/databases/(default)/documents/users/$uid"
            val fields = JSONObject()
            val maskPaths = org.json.JSONArray()
            val transforms = org.json.JSONArray()

            if (!exists) {
                // New users/{uid} document — must include all required fields and server timestamps to satisfy firestore.rules
                val createRole = if (isAdminUser && tokenVerified) "admin" else "student"
                val topperStatsFields = JSONObject().apply {
                    put("avgScore", JSONObject().put("integerValue", "0"))
                    put("streakDays", JSONObject().put("integerValue", "1"))
                    put("badgeUnlocked", JSONObject().put("booleanValue", false))
                }
                fields.apply {
                    put("uid", JSONObject().put("stringValue", uid))
                    put("email", JSONObject().put("stringValue", effectiveEmail))
                    put("name", JSONObject().put("stringValue", cleanName))
                    put("district", JSONObject().put("stringValue", cleanDistrict))
                    put("state", JSONObject().put("stringValue", "Bihar"))
                    put("role", JSONObject().put("stringValue", createRole))
                    put("storageMode", JSONObject().put("stringValue", "local_fallback"))
                    put("topperStats", JSONObject().put("mapValue", JSONObject().put("fields", topperStatsFields)))
                }
                listOf("uid", "email", "name", "district", "state", "role", "storageMode", "topperStats")
                    .forEach { maskPaths.put(it) }
                transforms.put(JSONObject().put("fieldPath", "createdAt").put("setToServerValue", "REQUEST_TIME"))
                transforms.put(JSONObject().put("fieldPath", "updatedAt").put("setToServerValue", "REQUEST_TIME"))
            } else if (isAdminUser && tokenVerified && existingRole != "admin" && existingRole != "owner") {
                fields.put("role", JSONObject().put("stringValue", "admin"))
                maskPaths.put("role")
                transforms.put(JSONObject().put("fieldPath", "updatedAt").put("setToServerValue", "REQUEST_TIME"))
            } else {
                fields.put("name", JSONObject().put("stringValue", cleanName))
                maskPaths.put("name")
                transforms.put(JSONObject().put("fieldPath", "updatedAt").put("setToServerValue", "REQUEST_TIME"))
            }

            val writeObj = JSONObject()
                .put("update", JSONObject().put("name", docName).put("fields", fields))
                .put("updateMask", JSONObject().put("fieldPaths", maskPaths))
                .put("updateTransforms", transforms)
            val commitBody = JSONObject().put("writes", org.json.JSONArray().put(writeObj)).toString()
            val commitUrl = "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents:commit"
            val conn = (URL(commitUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Authorization", "Bearer $idToken")
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                connectTimeout = 8000
                readTimeout = 8000
                doOutput = true
            }
            try {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(commitBody) }
                val code = conn.responseCode
                if (code !in 200..299) {
                    val errText = conn.errorStream?.let { s ->
                        BufferedReader(InputStreamReader(s, Charsets.UTF_8)).use { r -> r.readText() }
                    }.orEmpty()
                    Log.w(TAG, "users/$uid directory upsert failed ($code): ${errText.take(240)}")
                }
            } finally {
                conn.disconnect()
            }
        } catch (ex: Exception) {
            Log.w(TAG, "users/$uid directory upsert error: ${ex.message}")
        }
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
                IllegalStateException("Sahi mobile number dalen — jaise +91 98765 43210.")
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
                                                IllegalStateException(friendlyAuthError(ex))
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
                            Result.failure(IllegalStateException(friendlyAuthError(ex)))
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
                    cont.resume(Result.failure(IllegalStateException(friendlyAuthError(ex))))
                }
            }
        }
    }

    suspend fun verifyPhoneCode(context: Context, code: String): Result<GoogleUser> {
        val verificationId = pendingPhoneVerificationId
            ?: return Result.failure(
                IllegalStateException("OTP session expire ho gaya hai. Dobara OTP mangao.")
            )
        val cleanCode = code.trim()
        if (cleanCode.length < 4) {
            return Result.failure(IllegalStateException("Sahi OTP dalen."))
        }
        return try {
            val credential = PhoneAuthProvider.getCredential(verificationId, cleanCode)
            Result.success(signInWithPhoneCredential(context, credential))
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Phone OTP verify failed", ex)
            Result.failure(IllegalStateException(friendlyAuthError(ex)))
        }
    }

    suspend fun linkEmailPassword(
        context: Context,
        email: String,
        password: String
    ): Result<GoogleUser> {
        val cleanEmail = email.trim().lowercase()
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
            return Result.failure(IllegalStateException("Sahi email address dalen."))
        }
        if (password.length < 6) {
            return Result.failure(IllegalStateException("Password kam se kam 6 akshar ka hona chahiye."))
        }
        if (!isSdkReady()) {
            return Result.failure(IllegalStateException("Firebase Auth SDK ready nahi hai."))
        }
        val fu = FirebaseAuth.getInstance().currentUser
            ?: return Result.failure(IllegalStateException("Pehle sign in karein."))
        return try {
            val cred = EmailAuthProvider.getCredential(cleanEmail, password)
            val res = fu.linkWithCredential(cred).await()
            val updated = res.user ?: fu
            Result.success(saveFirebaseSdkSession(context, updated))
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Link email/password failed", ex)
            Result.failure(IllegalStateException(friendlyAuthError(ex)))
        }
    }

    suspend fun updatePassword(newPassword: String): Result<Unit> {
        if (newPassword.length < 6) {
            return Result.failure(IllegalStateException("Password kam se kam 6 akshar ka hona chahiye."))
        }
        if (!isSdkReady()) {
            return Result.failure(IllegalStateException("Firebase Auth SDK ready nahi hai."))
        }
        val fu = FirebaseAuth.getInstance().currentUser
            ?: return Result.failure(IllegalStateException("Pehle sign in karein."))
        return try {
            fu.updatePassword(newPassword).await()
            Result.success(Unit)
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Update password failed", ex)
            Result.failure(IllegalStateException(friendlyAuthError(ex)))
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
            onFailed("Pehle sign in karein.")
            return
        }
        val phone = normalizePhone(phoneRaw)
        if (phone == null) {
            onFailed("Sahi 10-digit mobile number dalen (jaise 9876543210 ya +919876543210).")
            return
        }
        val callbacks = object : PhoneAuthProvider.OnVerificationStateChangedCallbacks() {
            override fun onVerificationCompleted(credential: PhoneAuthCredential) {
                callbackScope.launch {
                    val result = try {
                        val fu = FirebaseAuth.getInstance().currentUser
                            ?: throw IllegalStateException("Pehle sign in karein.")
                        val res = fu.linkWithCredential(credential).await()
                        Result.success(saveFirebaseSdkSession(activity, res.user ?: fu))
                    } catch (ex: CancellationException) {
                        throw ex
                    } catch (ex: Exception) {
                        Log.e(TAG, "Auto phone link failed", ex)
                        Result.failure(IllegalStateException(friendlyAuthError(ex)))
                    }
                    onAutoVerified(result)
                }
            }

            override fun onVerificationFailed(ex: FirebaseException) {
                Log.e(TAG, "Phone link verification failed", ex)
                onFailed(friendlyAuthError(ex))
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
            onFailed(friendlyAuthError(ex))
        }
    }

    suspend fun verifyPhoneLinkCode(context: Context, code: String): Result<GoogleUser> {
        val verificationId = pendingPhoneVerificationId
            ?: return Result.failure(
                IllegalStateException("OTP session expire ho gaya hai. Dobara OTP mangao.")
            )
        val cleanCode = code.trim()
        if (cleanCode.length < 4) {
            return Result.failure(IllegalStateException("Sahi OTP dalen."))
        }
        if (!isSdkReady()) {
            return Result.failure(IllegalStateException("Firebase Auth SDK ready nahi hai."))
        }
        val fu = FirebaseAuth.getInstance().currentUser
            ?: return Result.failure(IllegalStateException("Pehle sign in karein."))
        return try {
            val credential = PhoneAuthProvider.getCredential(verificationId, cleanCode)
            val res = fu.linkWithCredential(credential).await()
            Result.success(saveFirebaseSdkSession(context, res.user ?: fu))
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Phone OTP link verify failed", ex)
            Result.failure(IllegalStateException(friendlyAuthError(ex)))
        }
    }

    suspend fun unlinkProvider(context: Context, providerId: String): Result<GoogleUser> {
        if (!isSdkReady()) {
            return Result.failure(IllegalStateException("Firebase Auth SDK ready nahi hai."))
        }
        val fu = FirebaseAuth.getInstance().currentUser
            ?: return Result.failure(IllegalStateException("Pehle sign in karein."))
        return try {
            val res = fu.unlink(providerId).await()
            Result.success(saveFirebaseSdkSession(context, res.user ?: fu))
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Unlink provider $providerId failed", ex)
            Result.failure(IllegalStateException(friendlyAuthError(ex)))
        }
    }

    suspend fun sendEmailLinkSignIn(context: Context, email: String): Result<Unit> {
        val cleanEmail = email.trim().lowercase()
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
            return Result.failure(IllegalStateException("Please enter a valid email address."))
        }
        if (!isSdkReady()) {
            return Result.failure(
                IllegalStateException("Email link login is not configured in this build.")
            )
        }
        return try {
            val settings = ActionCodeSettings.newBuilder()
                .setUrl("https://${BuildConfig.FIREBASE_PROJECT_ID}.firebaseapp.com/__/auth/links")
                .setHandleCodeInApp(true)
                .setAndroidPackageName("com.abhyasos.prep", true, null)
                .build()
            AppPreferences.prefs(context).edit()
                .putString(AppPreferences.KEY_EMAIL_LINK_EMAIL, cleanEmail)
                .apply()
            FirebaseAuth.getInstance().sendSignInLinkToEmail(cleanEmail, settings).await()
            Result.success(Unit)
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Send email link failed", ex)
            Result.failure(IllegalStateException(friendlyAuthError(ex)))
        }
    }

    suspend fun completeEmailLinkSignIn(context: Context, linkUrl: String): Result<GoogleUser> {
        if (!isSdkReady()) {
            return Result.failure(
                IllegalStateException("Email link login is not configured in this build.")
            )
        }
        val auth = FirebaseAuth.getInstance()
        if (!auth.isSignInWithEmailLink(linkUrl)) {
            return Result.failure(IllegalStateException("This link is not a valid sign-in link."))
        }
        val pendingEmail = AppPreferences.prefs(context)
            .getString(AppPreferences.KEY_EMAIL_LINK_EMAIL, "").orEmpty().trim()
        if (pendingEmail.isBlank()) {
            return Result.failure(
                IllegalStateException("Please request a new sign-in link from inside the app.")
            )
        }
        return try {
            val fu = auth.signInWithEmailLink(pendingEmail, linkUrl).await().user
                ?: throw IllegalStateException("Email link sign-in failed.")
            val user = saveFirebaseSdkSession(context, fu)
            AppPreferences.prefs(context).edit()
                .remove(AppPreferences.KEY_EMAIL_LINK_EMAIL)
                .apply()
            Result.success(user)
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            Log.e(TAG, "Email link sign-in failed", ex)
            Result.failure(IllegalStateException(friendlyAuthError(ex)))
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
        lastRoleSyncUid = ""
        lastRoleSyncMs = 0L
        EncryptedAuthPrefs.clearAuthKeys(context)
        AppPreferences.prefs(context).edit()
            .remove(PREF_GOOGLE_PHONE)
            .remove(AppPreferences.KEY_STUDENT_NAME)
            .remove(AppPreferences.KEY_ANALYTICS_JSON)
            .remove(AppPreferences.KEY_QUICK_REVISION_JSON)
            .remove(AppPreferences.KEY_COMPLETED_CHAPTERS_JSON)
            .remove(AppPreferences.KEY_BOOKMARKS_JSON)
            .remove(AppPreferences.KEY_SAVED_QUESTIONS_JSON)
            .remove(AppPreferences.KEY_WIDGET_TARGET_DATE)
            .remove(AppPreferences.KEY_WIDGET_TARGET_DONE)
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
                postForm(
                    urlStr = "https://securetoken.googleapis.com/v1/token?key=${BuildConfig.FIREBASE_API_KEY}",
                    body = "grant_type=refresh_token&refresh_token=" +
                        URLEncoder.encode(refreshToken, "UTF-8")
                )
            }
            saveTokens(context, json)
            EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_ID_TOKEN).ifBlank { stored }
        } catch (ex: CancellationException) {
            throw ex
        } catch (_: Exception) {
            stored.ifBlank { null }
        }
    }

    private fun exchangeGoogleIdToken(context: Context, googleIdToken: String): GoogleUser {
        val postBody = "id_token=${URLEncoder.encode(googleIdToken, "UTF-8")}&providerId=google.com"
        val body = JSONObject().apply {
            put("postBody", postBody)
            put("requestUri", "http://localhost")
            put("returnIdToken", true)
            put("returnSecureToken", true)
        }.toString()
        val json = postJson(
            urlStr = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${BuildConfig.FIREBASE_API_KEY}",
            body = body
        )

        val uid = json.optString("localId").trim()
        if (uid.isBlank()) {
            throw IllegalStateException(errorMessage(json, "Google sign-in returned no user id."))
        }
        val user = GoogleUser(
            uid = uid,
            email = json.optString("email").trim(),
            displayName = json.optString("displayName").trim(),
            photoUrl = json.optString("photoUrl").trim()
        )
        saveTokens(context, json)
        EncryptedAuthPrefs.edit(context)
            .putString(AppPreferences.KEY_GOOGLE_UID, user.uid)
            .putString(AppPreferences.KEY_GOOGLE_EMAIL, user.email)
            .putString(AppPreferences.KEY_GOOGLE_DISPLAY_NAME, user.displayName)
            .putString(AppPreferences.KEY_GOOGLE_PHOTO_URL, user.photoUrl)
            .apply()
        val idToken = json.optString("idToken").trim()
        if (idToken.isNotBlank()) {
            val appCtx = context.applicationContext
            val isAdm = user.email.isNotBlank() && adminEmails().any { it.equals(user.email, ignoreCase = true) }
            lastRoleSyncUid = user.uid
            lastRoleSyncMs = System.currentTimeMillis()
            callbackScope.launch(Dispatchers.IO) {
                upsertUserDocBestEffort(appCtx, user.uid, user.email, user.displayName, "", isAdm, idToken)
            }
        }
        return user
    }

    private fun saveTokens(context: Context, tokenJson: JSONObject) {
        val idToken = tokenJson.optString("idToken").trim()
        if (idToken.isBlank()) return
        val refreshToken = tokenJson.optString("refreshToken").trim()
            .ifBlank { EncryptedAuthPrefs.getString(context, AppPreferences.KEY_GOOGLE_REFRESH_TOKEN) }
        val expiresInSec = tokenJson.optString("expiresIn").toLongOrNull() ?: 3600L
        val editor = EncryptedAuthPrefs.edit(context)
            .putString(AppPreferences.KEY_GOOGLE_ID_TOKEN, idToken)
            .putLong(
                AppPreferences.KEY_GOOGLE_EXPIRY_MS,
                System.currentTimeMillis() + expiresInSec.coerceAtLeast(60L) * 1000L
            )
        if (refreshToken.isNotBlank()) {
            editor.putString(AppPreferences.KEY_GOOGLE_REFRESH_TOKEN, refreshToken)
        }
        editor.apply()
    }

    private fun errorMessage(json: JSONObject, fallback: String): String {
        val err = json.optJSONObject("error") ?: return fallback
        val message = err.optString("message").trim()
        return message.ifBlank { fallback }
    }

    private fun postJson(urlStr: String, body: String): JSONObject {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 10_000
            readTimeout = 15_000
            doOutput = true
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("User-Agent", "BSEB-Notes-Studio-Android-GoogleSignIn")
        }
        try {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.let { s ->
                BufferedReader(InputStreamReader(s, Charsets.UTF_8)).use { r -> r.readText() }
            }.orEmpty()
            val json = runCatching { JSONObject(text) }.getOrDefault(JSONObject())
            if (code !in 200..299) {
                throw IllegalStateException(errorMessage(json, "Google sign-in HTTP $code"))
            }
            return json
        } finally {
            conn.disconnect()
        }
    }

    private fun postForm(urlStr: String, body: String): JSONObject {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 10_000
            readTimeout = 15_000
            doOutput = true
            setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
            setRequestProperty("User-Agent", "BSEB-Notes-Studio-Android-GoogleSignIn")
        }
        try {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.let { s ->
                BufferedReader(InputStreamReader(s, Charsets.UTF_8)).use { r -> r.readText() }
            }.orEmpty()
            val json = runCatching { JSONObject(text) }.getOrDefault(JSONObject())
            if (code !in 200..299) {
                throw IllegalStateException(errorMessage(json, "Token refresh HTTP $code"))
            }
            return json
        } finally {
            conn.disconnect()
        }
    }
}
