package com.abhyasos.prep

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Keystore-backed store for Google / email-password auth tokens and profile fields.
 *
 * Migration strategy (transparent — existing users are NOT signed out):
 *   * Reads check EncryptedSharedPreferences first; on a miss they fall back to the
 *     legacy plaintext prefs, copy the value into the encrypted store, and delete the
 *     plaintext key. First launch after the update migrates automatically.
 *   * Writes go to EncryptedSharedPreferences only and also remove the key from
 *     plaintext so no plaintext copy lingers.
 *   * clearAuthKeys() wipes the auth keys from both stores (used by signOut).
 *
 * Requires API 23+; minSdk is 24 so this is safe on all supported devices.
 * The application context is used (never an Activity) so the cached
 * EncryptedSharedPreferences cannot leak an Activity. The first call does a
 * one-time Android Keystore operation (fast on supported devices).
 *
 * Managed keys (single source of truth: AppPreferences.KEY_GOOGLE_*):
 *   KEY_GOOGLE_UID, KEY_GOOGLE_EMAIL, KEY_GOOGLE_DISPLAY_NAME, KEY_GOOGLE_PHOTO_URL,
 *   KEY_GOOGLE_ID_TOKEN, KEY_GOOGLE_REFRESH_TOKEN, KEY_GOOGLE_EXPIRY_MS
 */
object EncryptedAuthPrefs {

    private const val ENCRYPTED_PREFS_NAME = "bseb_notes_auth_encrypted"

    @Volatile
    private var encryptedPrefs: SharedPreferences? = null

    private fun masterKey(context: Context): MasterKey =
        MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()

    internal fun <T> tryCreateEncryptedWithReset(
        createOnce: () -> T,
        deleteCorrupted: () -> Unit
    ): T? {
        return try {
            createOnce()
        } catch (_: Exception) {
            runCatching { deleteCorrupted() }
            try {
                createOnce()
            } catch (_: Exception) {
                null
            }
        }
    }

    internal fun <T> openEncryptedOrFallback(
        tryEncrypted: () -> T?,
        openFallback: () -> T
    ): T = tryEncrypted() ?: openFallback()

    /**
     * Opens an EncryptedSharedPreferences file safely. If Android Keystore keys were
     * invalidated (e.g., reinstall/OEM keystore reset causing AEADBadTagException),
     * the corrupted encrypted prefs file is deleted and recreated cleanly so app launch
     * never crashes.
     */
    fun openEncryptedPrefsSafely(context: Context, prefsName: String): SharedPreferences? {
        val appContext = context.applicationContext
        return tryCreateEncryptedWithReset(
            createOnce = {
                EncryptedSharedPreferences.create(
                    appContext,
                    prefsName,
                    masterKey(appContext),
                    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
                )
            },
            deleteCorrupted = { appContext.deleteSharedPreferences(prefsName) }
        )
    }

    private fun getEncryptedPrefs(context: Context): SharedPreferences {
        val appContext = context.applicationContext
        return encryptedPrefs ?: synchronized(this) {
            encryptedPrefs ?: openEncryptedOrFallback(
                tryEncrypted = { openEncryptedPrefsSafely(appContext, ENCRYPTED_PREFS_NAME) },
                openFallback = { appContext.getSharedPreferences("${ENCRYPTED_PREFS_NAME}_fallback", Context.MODE_PRIVATE) }
            ).also { encryptedPrefs = it }
        }
    }

    private fun plainPrefs(context: Context): SharedPreferences =
        context.getSharedPreferences(AppPreferences.PREFS_NAME, Context.MODE_PRIVATE)

    private const val KEY_BYOB_CONFIG_PREFIX = "byob_cfg_"
    private const val KEY_CLOUD_SNAPSHOT_PREFIX = "cloud_vault_snap_"
    private const val KEY_USER_ROLE_PREFIX = "user_role_"
    private const val KEY_LOCAL_VAULT_KEY_B64 = "local_vault_key_b64_v2"
    private const val KEY_OPENCODE_API_KEY = "opencode_api_key_v1"
    private const val LEGACY_CLOUD_SNAPSHOT_PREF = "cloud_vault_snapshot_v1"
    private const val LEGACY_ROLE_PREFS_NAME = "abhyasos_user_roles_v1"

    /** Copy a single key from plaintext into the encrypted store, then delete the plaintext copy. */
    private fun migrateIfNeeded(context: Context, key: String) {
        val enc = getEncryptedPrefs(context)
        if (enc.contains(key)) return
        val plain = plainPrefs(context)
        if (!plain.contains(key)) return
        val editor = enc.edit()
        when {
            key == AppPreferences.KEY_GOOGLE_EXPIRY_MS -> {
                editor.putLong(key, plain.getLong(key, 0L))
            }
            else -> {
                val value = plain.getString(key, null) ?: return
                editor.putString(key, value)
            }
        }
        editor.apply()
        plain.edit().remove(key).apply()
    }

    fun getString(context: Context, key: String, default: String = ""): String {
        val enc = getEncryptedPrefs(context)
        return if (enc.contains(key)) {
            enc.getString(key, default) ?: default
        } else {
            migrateIfNeeded(context, key)
            getEncryptedPrefs(context).getString(key, default) ?: default
        }
    }

    fun getLong(context: Context, key: String, default: Long = 0L): Long {
        val enc = getEncryptedPrefs(context)
        return if (enc.contains(key)) {
            enc.getLong(key, default)
        } else {
            migrateIfNeeded(context, key)
            getEncryptedPrefs(context).getLong(key, default)
        }
    }

    fun saveCachedUserRole(context: Context, uid: String, normalizedRole: String) {
        val cleanUid = uid.trim()
        if (cleanUid.isBlank()) return
        val encKey = KEY_USER_ROLE_PREFIX + cleanUid
        getEncryptedPrefs(context).edit().putString(encKey, normalizedRole).apply()
        context.applicationContext.getSharedPreferences(LEGACY_ROLE_PREFS_NAME, Context.MODE_PRIVATE)
            .edit().remove("role_$cleanUid").apply()
    }

    fun getCachedUserRole(context: Context, uid: String): String {
        val cleanUid = uid.trim()
        if (cleanUid.isBlank()) return ""
        val enc = getEncryptedPrefs(context)
        val encKey = KEY_USER_ROLE_PREFIX + cleanUid
        val existing = enc.getString(encKey, null)
        if (!existing.isNullOrBlank()) return existing
        val legacyPrefs = context.applicationContext.getSharedPreferences(LEGACY_ROLE_PREFS_NAME, Context.MODE_PRIVATE)
        val legacy = legacyPrefs.getString("role_$cleanUid", null).orEmpty().trim()
        if (legacy.isNotBlank()) {
            enc.edit().putString(encKey, legacy).apply()
            legacyPrefs.edit().remove("role_$cleanUid").apply()
            return legacy
        }
        return ""
    }

    fun saveByobConfigJson(context: Context, uid: String, configJson: String) {
        val cleanUid = uid.trim()
        if (cleanUid.isBlank() || configJson.length > 16_384) return
        val parsed = runCatching { org.json.JSONObject(configJson) }.getOrNull() ?: return
        val apiKey = parsed.optString("apiKey").trim()
        val projectId = parsed.optString("projectId").trim()
        val appId = parsed.optString("appId").trim()
        if (apiKey.isBlank() || projectId.isBlank() || appId.isBlank()) return
        val sanitized = org.json.JSONObject().apply {
            put("apiKey", apiKey)
            put("authDomain", parsed.optString("authDomain").trim().ifBlank { "$projectId.firebaseapp.com" })
            put("projectId", projectId)
            put("appId", appId)
            parsed.optString("storageBucket").trim().takeIf { it.isNotBlank() }?.let { put("storageBucket", it) }
            parsed.optString("messagingSenderId").trim().takeIf { it.isNotBlank() }?.let { put("messagingSenderId", it) }
        }
        getEncryptedPrefs(context).edit().putString(KEY_BYOB_CONFIG_PREFIX + cleanUid, sanitized.toString()).apply()
    }

    fun getByobConfigJson(context: Context, uid: String): String {
        val cleanUid = uid.trim()
        if (cleanUid.isBlank()) return ""
        return getEncryptedPrefs(context).getString(KEY_BYOB_CONFIG_PREFIX + cleanUid, "").orEmpty()
    }

    fun getByobStatusJson(context: Context, uid: String): String {
        val raw = getByobConfigJson(context, uid)
        if (raw.isBlank()) return """{"configured":false,"projectId":""}"""
        val obj = runCatching { org.json.JSONObject(raw) }.getOrNull()
            ?: return """{"configured":false,"projectId":""}"""
        return org.json.JSONObject().apply {
            put("configured", obj.optString("apiKey").isNotBlank() && obj.optString("projectId").isNotBlank())
            put("projectId", obj.optString("projectId", ""))
        }.toString()
    }

    fun clearByobConfig(context: Context, uid: String? = null) {
        val enc = getEncryptedPrefs(context)
        val ed = enc.edit()
        val cleanUid = uid?.trim().orEmpty()
        if (cleanUid.isNotBlank()) {
            ed.remove(KEY_BYOB_CONFIG_PREFIX + cleanUid)
        } else {
            enc.all.keys.filter { it.startsWith(KEY_BYOB_CONFIG_PREFIX) }.forEach { ed.remove(it) }
        }
        ed.apply()
    }

    fun saveCloudVaultSnapshot(context: Context, uid: String, snapshotJson: String) {
        val cleanUid = uid.trim()
        if (cleanUid.isBlank() || snapshotJson.length > 2_000_000) return
        getEncryptedPrefs(context).edit().putString(KEY_CLOUD_SNAPSHOT_PREFIX + cleanUid, snapshotJson).apply()
        plainPrefs(context).edit().remove(LEGACY_CLOUD_SNAPSHOT_PREF).apply()
    }

    fun getCloudVaultSnapshot(context: Context, uid: String): String {
        val cleanUid = uid.trim()
        val enc = getEncryptedPrefs(context)
        if (cleanUid.isNotBlank()) {
            val existing = enc.getString(KEY_CLOUD_SNAPSHOT_PREFIX + cleanUid, null)
            if (!existing.isNullOrBlank()) return existing
        }
        val legacy = plainPrefs(context).getString(LEGACY_CLOUD_SNAPSHOT_PREF, "").orEmpty().trim()
        if (legacy.isNotBlank() && cleanUid.isNotBlank()) {
            enc.edit().putString(KEY_CLOUD_SNAPSHOT_PREFIX + cleanUid, legacy).apply()
            plainPrefs(context).edit().remove(LEGACY_CLOUD_SNAPSHOT_PREF).apply()
            return legacy
        }
        return "{}"
    }

    fun clearCloudVaultSnapshot(context: Context, uid: String? = null) {
        val enc = getEncryptedPrefs(context)
        val ed = enc.edit()
        val cleanUid = uid?.trim().orEmpty()
        if (cleanUid.isNotBlank()) {
            ed.remove(KEY_CLOUD_SNAPSHOT_PREFIX + cleanUid)
        } else {
            enc.all.keys.filter { it.startsWith(KEY_CLOUD_SNAPSHOT_PREFIX) }.forEach { ed.remove(it) }
        }
        ed.apply()
        plainPrefs(context).edit().remove(LEGACY_CLOUD_SNAPSHOT_PREF).apply()
    }

    @Synchronized
    fun getOrCreateLocalVaultKeyB64(context: Context): String {
        val enc = getEncryptedPrefs(context)
        val existing = enc.getString(KEY_LOCAL_VAULT_KEY_B64, "").orEmpty().trim()
        if (existing.length >= 32) return existing
        val bytes = ByteArray(32)
        java.security.SecureRandom().nextBytes(bytes)
        val created = android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
        enc.edit().putString(KEY_LOCAL_VAULT_KEY_B64, created).apply()
        return created
    }

    /** Stores the user's BYO OpenCode / OpenAI-compatible API key strictly in Keystore-backed storage. */
    fun saveOpenCodeApiKey(context: Context, apiKey: String) {
        val clean = apiKey.trim().take(512)
        val enc = getEncryptedPrefs(context)
        if (clean.isEmpty()) {
            enc.edit().remove(KEY_OPENCODE_API_KEY).apply()
        } else {
            enc.edit().putString(KEY_OPENCODE_API_KEY, clean).apply()
        }
    }

    fun getOpenCodeApiKey(context: Context): String =
        getEncryptedPrefs(context).getString(KEY_OPENCODE_API_KEY, "").orEmpty().trim()

    fun clearOpenCodeApiKey(context: Context) {
        getEncryptedPrefs(context).edit().remove(KEY_OPENCODE_API_KEY).apply()
    }

    fun edit(context: Context): Editor = Editor(context)

    class Editor(private val context: Context) {
        private val enc = getEncryptedPrefs(context)
        private val plain = plainPrefs(context)
        private val editor = enc.edit()
        private val plainRemovals = mutableListOf<String>()
        private var hasChanges = false

        fun putString(key: String, value: String): Editor {
            editor.putString(key, value)
            plainRemovals.add(key)
            hasChanges = true
            return this
        }

        fun putLong(key: String, value: Long): Editor {
            editor.putLong(key, value)
            plainRemovals.add(key)
            hasChanges = true
            return this
        }

        fun remove(key: String): Editor {
            editor.remove(key)
            plainRemovals.add(key)
            hasChanges = true
            return this
        }

        fun apply() {
            if (hasChanges) {
                editor.apply()
                if (plainRemovals.isNotEmpty()) {
                    val pEditor = plain.edit()
                    plainRemovals.forEach { pEditor.remove(it) }
                    pEditor.apply()
                }
            }
        }
    }

    /** Wipe the auth keys, cached roles, BYOB configs, and cloud vault snapshots from both encrypted and plaintext stores (sign-out). */
    fun clearAuthKeys(context: Context) {
        val keys = listOf(
            AppPreferences.KEY_GOOGLE_UID,
            AppPreferences.KEY_GOOGLE_EMAIL,
            AppPreferences.KEY_GOOGLE_DISPLAY_NAME,
            AppPreferences.KEY_GOOGLE_PHOTO_URL,
            AppPreferences.KEY_GOOGLE_ID_TOKEN,
            AppPreferences.KEY_GOOGLE_REFRESH_TOKEN,
            AppPreferences.KEY_GOOGLE_EXPIRY_MS,
            "google_auth_phone"
        )
        val enc = getEncryptedPrefs(context)
        val encEditor = enc.edit()
        keys.forEach { encEditor.remove(it) }
        enc.all.keys.filter {
            it.startsWith(KEY_BYOB_CONFIG_PREFIX) ||
                it.startsWith(KEY_CLOUD_SNAPSHOT_PREFIX) ||
                it.startsWith(KEY_USER_ROLE_PREFIX)
        }.forEach { encEditor.remove(it) }
        encEditor.apply()

        val plainEditor = plainPrefs(context).edit()
        keys.forEach { plainEditor.remove(it) }
        plainEditor.remove(LEGACY_CLOUD_SNAPSHOT_PREF)
        plainEditor.apply()

        context.applicationContext.getSharedPreferences(LEGACY_ROLE_PREFS_NAME, Context.MODE_PRIVATE)
            .edit().clear().apply()
    }
}
