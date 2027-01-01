package com.abhyasos.prep

import android.content.Context
import android.util.Log
import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.auth.FirebaseAuthMultiFactorException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * Identity Toolkit REST, Firestore user-directory sync, token storage, and error-formatting
 * helpers split out of GoogleSignInManager.
 */
internal object GoogleSignInRestHelpers {

    private const val TAG = "GoogleSignIn"

    fun friendlyAuthError(ex: Throwable): String {
        val msg = (ex.message ?: "").uppercase()
        return when {
            ex is FirebaseAuthMultiFactorException ||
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
                "Enter a valid mobile number (e.g., +91 98765 43210)."
            msg.contains("INVALID_VERIFICATION_CODE") || msg.contains("INVALID_CODE") ->
                "Invalid OTP. Please enter the correct code."
            msg.contains("CODE_EXPIRED") || msg.contains("SESSION_EXPIRED") ->
                "OTP expired. Please request a new OTP."
            msg.contains("QUOTA_EXCEEDED") ->
                "Aaj ke OTP ki limit poori ho gayi hai. Thodi der baad try karen."
            msg.contains("APP_NOT_AUTHORIZED") || msg.contains("APP_VERIFICATION") ||
                msg.contains("RECAPTCHA") || msg.contains("PLAY_INTEGRITY") ||
                msg.contains("SAFETYNET") || msg.contains("UNABLE_TO_VERIFY") ||
                msg.contains("MISSING_CLIENT_IDENTIFIER") ->
                "Phone verification failed (${(ex as? FirebaseAuthException)?.errorCode ?: "APP_VERIFY"}). Check SHA-1/SHA-256 or Play Integrity in Firebase Console."
            msg.contains("BILLING_NOT_ENABLED") ->
                "Firebase project me Phone Auth SMS quota/billing limit active hai."
            else -> ex.message ?: "Authentication failed. Please try again."
        }
    }

    fun fetchUserDocStatusBestEffort(uid: String, idToken: String): Pair<Boolean, String?> {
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
                true to (if (rawRole.isBlank()) null else GoogleSignInManager.sanitizeUserRole(rawRole))
            } finally {
                conn.disconnect()
            }
        } catch (_: Exception) {
            false to null
        }
    }

    fun upsertUserDocBestEffort(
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
            val tokenVerified = GoogleSignInManager.isIdTokenEmailVerified(idToken)
            val tokenEmail = GoogleSignInManager.decodeIdTokenPayload(idToken)?.optString("email", "").orEmpty().trim().lowercase()
            val effectiveEmail = tokenEmail.ifBlank { email.trim().lowercase() }.take(140)
            val resolvedRole = when {
                existingRole == "super_admin" -> "super_admin"
                existingRole == "owner" -> "super_admin" // migrate legacy owner role to canonical super_admin
                isAdminUser && tokenVerified && (existingRole.isNullOrBlank() || existingRole == "student") -> "admin"
                !existingRole.isNullOrBlank() -> existingRole
                isAdminUser && tokenVerified -> "admin"
                else -> "student"
            }
            GoogleSignInManager.setCachedUserRole(context, uid, resolvedRole)

            if (effectiveEmail.length < 3) {
                Log.w(TAG, "Skipping users/$uid directory sync: no email claim in token (phone-only account).")
                return
            }

            val cleanName = name.trim().ifBlank { effectiveEmail.substringBefore('@') }.ifBlank { "Student" }.take(64)
            val cleanDistrict = AppPreferences.getStudentDistrict(context).trim().ifBlank { "Patna" }.take(48)
            val docName = "projects/$projectId/databases/(default)/documents/users/$uid"
            val fields = JSONObject()
            val maskPaths = JSONArray()
            val transforms = JSONArray()

            if (!exists) {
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
            } else if (isAdminUser && tokenVerified && existingRole != "admin" && existingRole != "super_admin" && existingRole != "owner") {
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
            val commitBody = JSONObject().put("writes", JSONArray().put(writeObj)).toString()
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

    fun exchangeGoogleIdToken(context: Context, googleIdToken: String): GoogleSignInManager.GoogleUser {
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
        val user = GoogleSignInManager.GoogleUser(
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
        AppPreferences.saveRecentLoginIdentity(
            context = context,
            identifier = user.email,
            displayName = user.displayName,
            provider = "google.com"
        )
        AppPreferences.setPolicyConsentAccepted(context, true)
        AppPreferences.setPortalGuestModeActive(context, false)
        val idToken = json.optString("idToken").trim()
        if (idToken.isNotBlank()) {
            val appCtx = context.applicationContext
            val isAdm = user.email.isNotBlank() && GoogleSignInManager.adminEmails().any { it.equals(user.email, ignoreCase = true) }
            GoogleSignInManager.markRoleSynced(user.uid)
            GoogleSignInManager.callbackScope.launch(Dispatchers.IO) {
                upsertUserDocBestEffort(appCtx, user.uid, user.email, user.displayName, "", isAdm, idToken)
            }
        }
        return user
    }

    fun saveTokens(context: Context, tokenJson: JSONObject) {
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

    fun errorMessage(json: JSONObject, fallback: String): String {
        val err = json.optJSONObject("error") ?: return fallback
        val message = err.optString("message").trim()
        return message.ifBlank { fallback }
    }

    fun postJson(urlStr: String, body: String): JSONObject {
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

    fun postForm(urlStr: String, body: String): JSONObject {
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
