package com.abhyasos.prep

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.Locale

/**
 * Phase 9.3 privacy operations (DSAR, data inventory, consent, access audit) and Phase 9.4 secrets & incident readiness operations for [AdminPanelManager].
 */
// ==================== Phase 9.3 — Privacy operations (PHP panel) ====================

/** List data inventory entries (GET /api/admin/privacy/inventory). */
suspend fun AdminPanelManager.fetchPrivacyInventory(context: Context): Result<List<AdminPanelManager.PrivacyInventoryEntry>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/privacy/inventory")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("inventory") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
        val list = mutableListOf<AdminPanelManager.PrivacyInventoryEntry>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(AdminPanelManager.PrivacyInventoryEntry(
                    id = o.optString("id", "").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
                    domain = o.optString("domain", ""),
                    table = o.optString("table", ""),
                    column = o.optString("column").takeIf { it.isNotBlank() },
                    dataCategory = o.optString("data_category", o.optString("dataCategory", "")),
                    pii = o.optBoolean("pii", false),
                    retentionDays = o.optInt("retention_days", o.optInt("retentionDays", 0)),
                    lawfulBasis = o.optString("lawful_basis", o.optString("lawfulBasis", "")),
                    createdAt = o.optString("created_at").takeIf { it.isNotBlank() },
                    updatedAt = o.optString("updated_at").takeIf { it.isNotBlank() },
                ))
            }
        }
        Result.success(list)
    } catch (ex: Exception) {
        Log.e(TAG, "fetchPrivacyInventory failed", ex)
        Result.failure(ex)
    }
}

/** Upsert one inventory entry (POST /api/admin/privacy/inventory). */
suspend fun AdminPanelManager.savePrivacyInventory(
    context: Context,
    domain: String,
    table: String,
    column: String?,
    dataCategory: String,
    pii: Boolean,
    retentionDays: Int,
    lawfulBasis: String,
    id: String? = null,
): Result<Unit> = withContext(Dispatchers.IO) {
    try {
        val body = JSONObject().apply {
            put("domain", domain.trim())
            put("table", table.trim())
            if (column?.isNotBlank() == true) put("column", column?.trim() ?: "")
            put("data_category", dataCategory.trim())
            put("pii", pii)
            put("retention_days", retentionDays.coerceAtLeast(0))
            put("lawful_basis", lawfulBasis.trim())
            if (id?.isNotBlank() == true) put("id", id.trim())
        }
        val res = phpPostJson(context, "/api/admin/privacy/inventory", body)
        res.map { Unit }
    } catch (ex: Exception) {
        Log.e(TAG, "savePrivacyInventory failed", ex)
        Result.failure(ex)
    }
}

/** List DSAR requests (GET /api/admin/privacy/requests). */
suspend fun AdminPanelManager.fetchPrivacyRequests(context: Context): Result<List<AdminPanelManager.PrivacyRequest>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/privacy/requests")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("requests") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
        val list = mutableListOf<AdminPanelManager.PrivacyRequest>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(AdminPanelManager.PrivacyRequest(
                    id = o.optString("id", "").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
                    type = o.optString("type", "export"),
                    subjectUid = o.optString("subject_uid").takeIf { it.isNotBlank() },
                    subjectEmail = o.optString("subject_email").takeIf { it.isNotBlank() },
                    status = o.optString("status", "pending"),
                    createdAt = o.optString("created_at").takeIf { it.isNotBlank() },
                    resolvedAt = o.optString("resolved_at").takeIf { it.isNotBlank() },
                    resolvedBy = o.optString("resolved_by").takeIf { it.isNotBlank() },
                    note = o.optString("note").takeIf { it.isNotBlank() },
                ))
            }
        }
        Result.success(list)
    } catch (ex: Exception) {
        Log.e(TAG, "fetchPrivacyRequests failed", ex)
        Result.failure(ex)
    }
}

/** Create a DSAR request (POST /api/admin/privacy/requests). */
suspend fun AdminPanelManager.createPrivacyRequest(
    context: Context,
    type: String,
    subjectUid: String?,
    subjectEmail: String?,
    note: String?,
): Result<AdminPanelManager.PrivacyRequest> = withContext(Dispatchers.IO) {
    try {
        val cleanType = type.trim().lowercase(Locale.US)
        if (cleanType !in setOf("export", "correction", "deletion", "restrict")) {
            throw IllegalArgumentException("Invalid request type: $type")
        }
        val body = JSONObject().apply {
            put("type", cleanType)
            if (subjectUid?.isNotBlank() == true) put("subject_uid", subjectUid?.trim() ?: "")
            if (subjectEmail?.isNotBlank() == true) put("subject_email", subjectEmail?.trim() ?: "")
            if (note?.isNotBlank() == true) put("note", note?.trim() ?: "")
        }
        val res = phpPostJson(context, "/api/admin/privacy/requests", body)
        val json = JSONObject(res.getOrElse { "{}" })
        val id = json.optString("id").takeIf { it.isNotBlank() }
            ?: json.optString("requestId").takeIf { it.isNotBlank() }
            ?: java.util.UUID.randomUUID().toString()
        Result.success(AdminPanelManager.PrivacyRequest(
            id = id,
            type = cleanType,
            subjectUid = subjectUid?.takeIf { it.isNotBlank() },
            subjectEmail = subjectEmail?.takeIf { it.isNotBlank() },
            status = "pending",
            createdAt = null,
            resolvedAt = null,
            resolvedBy = null,
            note = note?.takeIf { it.isNotBlank() },
        ))
    } catch (ex: Exception) {
        Log.e(TAG, "createPrivacyRequest failed", ex)
        Result.failure(ex)
    }
}

/** Resolve a DSAR request (POST /api/admin/privacy/requests/{id}/resolve). */
suspend fun AdminPanelManager.resolvePrivacyRequest(
    context: Context,
    requestId: String,
    status: String,
    note: String? = null,
): Result<Unit> = withContext(Dispatchers.IO) {
    try {
        val cleanStatus = status.trim().lowercase(Locale.US)
        if (cleanStatus !in setOf("completed", "rejected", "cancelled")) {
            throw IllegalArgumentException("Invalid status: $status")
        }
        val body = JSONObject().apply {
            put("status", cleanStatus)
            if (!note.isNullOrBlank()) put("note", note.trim())
        }
        val res = phpPostJson(context, "/api/admin/privacy/requests/$requestId/resolve", body)
        res.map { Unit }
    } catch (ex: Exception) {
        Log.e(TAG, "resolvePrivacyRequest failed", ex)
        Result.failure(ex)
    }
}

/** Current user's consent / preferences (GET /api/admin/privacy/consent). */
suspend fun AdminPanelManager.fetchPrivacyConsent(context: Context): Result<AdminPanelManager.PrivacyConsent> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/privacy/consent")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val c = json.optJSONObject("consent") ?: json
        Result.success(AdminPanelManager.PrivacyConsent(
            marketing = c.optBoolean("marketing", false),
            analytics = c.optBoolean("analytics", false),
            profileSharing = c.optBoolean("profile_sharing", c.optBoolean("profileSharing", false)),
            essential = c.optBoolean("essential", true),
            updatedAt = c.optString("updated_at").takeIf { it.isNotBlank() },
        ))
    } catch (ex: Exception) {
        Log.e(TAG, "fetchPrivacyConsent failed", ex)
        Result.failure(ex)
    }
}

/** Update current user's consent / preferences (POST /api/admin/privacy/consent). */
suspend fun AdminPanelManager.savePrivacyConsent(
    context: Context,
    marketing: Boolean,
    analytics: Boolean,
    profileSharing: Boolean,
    essential: Boolean,
): Result<Unit> = withContext(Dispatchers.IO) {
    try {
        val body = JSONObject().apply {
            put("marketing", marketing)
            put("analytics", analytics)
            put("profile_sharing", profileSharing)
            put("essential", essential)
        }
        val res = phpPostJson(context, "/api/admin/privacy/consent", body)
        res.map { Unit }
    } catch (ex: Exception) {
        Log.e(TAG, "savePrivacyConsent failed", ex)
        Result.failure(ex)
    }
}

/** Sensitive-data access audit log (GET /api/admin/privacy/access-audit). */
suspend fun AdminPanelManager.fetchPrivacyAccessAudit(context: Context): Result<List<AdminPanelManager.PrivacyAccessAuditEntry>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/privacy/access-audit")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("audit") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
        val list = mutableListOf<AdminPanelManager.PrivacyAccessAuditEntry>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(AdminPanelManager.PrivacyAccessAuditEntry(
                    id = o.optString("id", "").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
                    actor = o.optString("actor").takeIf { it.isNotBlank() },
                    target = o.optString("target").takeIf { it.isNotBlank() },
                    domain = o.optString("domain").takeIf { it.isNotBlank() },
                    action = o.optString("action").takeIf { it.isNotBlank() },
                    recordType = o.optString("record_type").takeIf { it.isNotBlank() },
                    recordId = o.optString("record_id").takeIf { it.isNotBlank() },
                    timestamp = o.optString("timestamp").takeIf { it.isNotBlank() },
                ))
            }
        }
        Result.success(list)
    } catch (ex: Exception) {
        Log.e(TAG, "fetchPrivacyAccessAudit failed", ex)
        Result.failure(ex)
    }
}

// ==================== Phase 9.4 — Secrets & incident readiness (PHP panel) ====================

/** Secret rotation registry — list registered secrets (GET /api/admin/security/secrets). */
suspend fun AdminPanelManager.fetchSecuritySecrets(context: Context): Result<List<AdminPanelManager.SecuritySecret>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/security/secrets")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("secrets") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
        val list = mutableListOf<AdminPanelManager.SecuritySecret>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(AdminPanelManager.SecuritySecret(
                    id = o.optString("id", "").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
                    name = o.optString("name", ""),
                    secretType = o.optString("secret_type", o.optString("secretType")).takeIf { it.isNotBlank() },
                    rotatedAt = o.optString("rotated_at").takeIf { it.isNotBlank() },
                    nextRotationAt = o.optString("next_rotation_at").takeIf { it.isNotBlank() },
                    rotatedBy = o.optString("rotated_by").takeIf { it.isNotBlank() },
                    status = o.optString("status").takeIf { it.isNotBlank() },
                    note = o.optString("note").takeIf { it.isNotBlank() },
                ))
            }
        }
        Result.success(list)
    } catch (ex: Exception) {
        Log.e(TAG, "fetchSecuritySecrets failed", ex)
        Result.failure(ex)
    }
}

/** Rotate or register a secret (super_admin only) — POST /api/admin/security/secrets/rotate. */
suspend fun AdminPanelManager.rotateSecuritySecret(
    context: Context,
    name: String,
    secretType: String? = null,
    note: String? = null,
): Result<AdminPanelManager.SecuritySecret> = withContext(Dispatchers.IO) {
    try {
        val cleanName = name.trim()
        if (cleanName.isBlank()) throw IllegalArgumentException("Secret name is required.")
        val body = JSONObject().apply {
            put("name", cleanName)
            if (secretType?.isNotBlank() == true) put("secret_type", secretType?.trim() ?: "")
            if (note?.isNotBlank() == true) put("note", note?.trim() ?: "")
        }
        val res = phpPostJson(context, "/api/admin/security/secrets/rotate", body)
        val json = JSONObject(res.getOrElse { "{}" })
        val s = json.optJSONObject("secret") ?: json
        Result.success(AdminPanelManager.SecuritySecret(
            id = s.optString("id").takeIf { it.isNotBlank() } ?: java.util.UUID.randomUUID().toString(),
            name = s.optString("name", cleanName),
            secretType = s.optString("secret_type", s.optString("secretType")).takeIf { it.isNotBlank() },
            rotatedAt = s.optString("rotated_at").takeIf { it.isNotBlank() },
            nextRotationAt = s.optString("next_rotation_at").takeIf { it.isNotBlank() },
            rotatedBy = s.optString("rotated_by").takeIf { it.isNotBlank() },
            status = s.optString("status").takeIf { it.isNotBlank() },
            note = s.optString("note").takeIf { it.isNotBlank() },
        ))
    } catch (ex: Exception) {
        Log.e(TAG, "rotateSecuritySecret failed", ex)
        Result.failure(ex)
    }
}

/** Security headers / cookie settings — list (GET /api/admin/security/headers). */
suspend fun AdminPanelManager.fetchSecurityHeaders(context: Context): Result<List<AdminPanelManager.SecurityHeader>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/security/headers")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("headers") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
        val list = mutableListOf<AdminPanelManager.SecurityHeader>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(AdminPanelManager.SecurityHeader(
                    id = o.optString("id").takeIf { it.isNotBlank() },
                    name = o.optString("name", ""),
                    value = o.optString("value", ""),
                    appliesTo = o.optString("applies_to", o.optString("appliesTo")).takeIf { it.isNotBlank() },
                    createdAt = o.optString("created_at").takeIf { it.isNotBlank() },
                    updatedAt = o.optString("updated_at").takeIf { it.isNotBlank() },
                ))
            }
        }
        Result.success(list)
    } catch (ex: Exception) {
        Log.e(TAG, "fetchSecurityHeaders failed", ex)
        Result.failure(ex)
    }
}

/** Upsert a security header / cookie setting (POST /api/admin/security/headers). */
suspend fun AdminPanelManager.saveSecurityHeader(
    context: Context,
    name: String,
    value: String,
    appliesTo: String? = null,
): Result<AdminPanelManager.SecurityHeader> = withContext(Dispatchers.IO) {
    try {
        val cleanName = name.trim()
        if (cleanName.isBlank()) throw IllegalArgumentException("Header/cookie name is required.")
        val body = JSONObject().apply {
            put("name", cleanName)
            put("value", value.trim())
            if (appliesTo?.isNotBlank() == true) put("applies_to", appliesTo.trim())
        }
        val res = phpPostJson(context, "/api/admin/security/headers", body)
        val json = JSONObject(res.getOrElse { "{}" })
        val h = json.optJSONObject("header") ?: json
        Result.success(AdminPanelManager.SecurityHeader(
            id = h.optString("id").takeIf { it.isNotBlank() },
            name = h.optString("name", cleanName),
            value = h.optString("value", value.trim()),
            appliesTo = h.optString("applies_to", h.optString("appliesTo")).takeIf { it.isNotBlank() },
            createdAt = h.optString("created_at").takeIf { it.isNotBlank() },
            updatedAt = h.optString("updated_at").takeIf { it.isNotBlank() },
        ))
    } catch (ex: Exception) {
        Log.e(TAG, "saveSecurityHeader failed", ex)
        Result.failure(ex)
    }
}

/** Incident records — list (GET /api/admin/security/incidents). */
suspend fun AdminPanelManager.fetchSecurityIncidents(context: Context): Result<List<AdminPanelManager.SecurityIncident>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/security/incidents")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("incidents") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
        val list = mutableListOf<AdminPanelManager.SecurityIncident>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(AdminPanelManager.SecurityIncident(
                    id = o.optString("id").takeIf { it.isNotBlank() },
                    title = o.optString("title", ""),
                    severity = o.optString("severity").takeIf { it.isNotBlank() },
                    status = o.optString("status").takeIf { it.isNotBlank() },
                    description = o.optString("description").takeIf { it.isNotBlank() },
                    resolutionNote = o.optString("resolution_note", o.optString("resolutionNote")).takeIf { it.isNotBlank() },
                    reportedAt = o.optString("reported_at").takeIf { it.isNotBlank() },
                    resolvedAt = o.optString("resolved_at").takeIf { it.isNotBlank() },
                    reportedBy = o.optString("reported_by").takeIf { it.isNotBlank() },
                ))
            }
        }
        Result.success(list)
    } catch (ex: Exception) {
        Log.e(TAG, "fetchSecurityIncidents failed", ex)
        Result.failure(ex)
    }
}

/** Create or update an incident record (POST /api/admin/security/incidents). */
suspend fun AdminPanelManager.saveSecurityIncident(
    context: Context,
    title: String,
    severity: String? = null,
    status: String? = null,
    description: String? = null,
    resolutionNote: String? = null,
    id: String? = null,
): Result<AdminPanelManager.SecurityIncident> = withContext(Dispatchers.IO) {
    try {
        val cleanTitle = title.trim()
        if (cleanTitle.isBlank()) throw IllegalArgumentException("Incident title is required.")
        val body = JSONObject().apply {
            put("title", cleanTitle)
            if (severity?.isNotBlank() == true) put("severity", severity?.trim() ?: "")
            if (status?.isNotBlank() == true) put("status", status?.trim() ?: "")
            if (description?.isNotBlank() == true) put("description", description?.trim() ?: "")
            if (resolutionNote?.isNotBlank() == true) put("resolution_note", resolutionNote?.trim() ?: "")
            if (id?.isNotBlank() == true) put("id", id.trim())
        }
        val res = phpPostJson(context, "/api/admin/security/incidents", body)
        val json = JSONObject(res.getOrElse { "{}" })
        val inc = json.optJSONObject("incident") ?: json
        Result.success(AdminPanelManager.SecurityIncident(
            id = inc.optString("id").takeIf { it.isNotBlank() },
            title = inc.optString("title", cleanTitle),
            severity = inc.optString("severity").takeIf { it.isNotBlank() },
            status = inc.optString("status").takeIf { it.isNotBlank() },
            description = inc.optString("description").takeIf { it.isNotBlank() },
            resolutionNote = inc.optString("resolution_note", inc.optString("resolutionNote")).takeIf { it.isNotBlank() },
            reportedAt = inc.optString("reported_at").takeIf { it.isNotBlank() },
            resolvedAt = inc.optString("resolved_at").takeIf { it.isNotBlank() },
            reportedBy = inc.optString("reported_by").takeIf { it.isNotBlank() },
        ))
    } catch (ex: Exception) {
        Log.e(TAG, "saveSecurityIncident failed", ex)
        Result.failure(ex)
    }
}

/** Revoke credentials for a user (super_admin only) — POST /api/admin/security/credential-revoke. */
suspend fun AdminPanelManager.revokeCredential(
    context: Context,
    userId: String,
    credentialType: String,
    reason: String? = null,
    scope: String? = null,
): Result<AdminPanelManager.CredentialRevocation> = withContext(Dispatchers.IO) {
    try {
        val cleanUid = userId.trim()
        val cleanType = credentialType.trim()
        if (cleanUid.isBlank()) throw IllegalArgumentException("User ID is required.")
        if (cleanType.isBlank()) throw IllegalArgumentException("Credential type is required.")
        val body = JSONObject().apply {
            put("userId", cleanUid)
            put("credential_type", cleanType)
            if (reason?.isNotBlank() == true) put("reason", reason?.trim() ?: "")
            if (scope?.isNotBlank() == true) put("scope", scope?.trim() ?: "")
        }
        val res = phpPostJson(context, "/api/admin/security/credential-revoke", body)
        val json = JSONObject(res.getOrElse { "{}" })
        Result.success(AdminPanelManager.CredentialRevocation(
            userId = cleanUid,
            credentialType = cleanType,
            reason = reason?.takeIf { it.isNotBlank() },
            scope = scope?.takeIf { it.isNotBlank() },
            revokedAt = json.optString("revoked_at").takeIf { it.isNotBlank() },
            revokedBy = json.optString("revoked_by").takeIf { it.isNotBlank() },
            status = json.optString("status").takeIf { it.isNotBlank() },
        ))
    } catch (ex: Exception) {
        Log.e(TAG, "revokeCredential failed", ex)
        Result.failure(ex)
    }
}

/** Audit retention policies — list (GET /api/admin/security/audit-retention). */
suspend fun AdminPanelManager.fetchAuditRetention(context: Context): Result<List<AdminPanelManager.AuditRetentionPolicy>> = withContext(Dispatchers.IO) {
    try {
        val res = phpGetJson(context, "/api/admin/security/audit-retention")
        val text = res.getOrNull() ?: "{}"
        val json = JSONObject(text)
        val arr = json.optJSONArray("policies") ?: (if (json.has("entries")) json.optJSONArray("entries") else null)
        val list = mutableListOf<AdminPanelManager.AuditRetentionPolicy>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(AdminPanelManager.AuditRetentionPolicy(
                    id = o.optString("id").takeIf { it.isNotBlank() },
                    logType = o.optString("log_type", o.optString("logType", "")),
                    retentionDays = o.optInt("retention_days", o.optInt("retentionDays", 0)),
                    archiveBeforeDelete = o.optBoolean("archive_before_delete", o.optBoolean("archiveBeforeDelete", false)),
                    createdAt = o.optString("created_at").takeIf { it.isNotBlank() },
                    updatedAt = o.optString("updated_at").takeIf { it.isNotBlank() },
                ))
            }
        }
        Result.success(list)
    } catch (ex: Exception) {
        Log.e(TAG, "fetchAuditRetention failed", ex)
        Result.failure(ex)
    }
}

/** Upsert an audit retention policy (POST /api/admin/security/audit-retention). */
suspend fun AdminPanelManager.saveAuditRetention(
    context: Context,
    logType: String,
    retentionDays: Int,
    archiveBeforeDelete: Boolean,
    id: String? = null,
): Result<AdminPanelManager.AuditRetentionPolicy> = withContext(Dispatchers.IO) {
    try {
        val cleanType = logType.trim()
        if (cleanType.isBlank()) throw IllegalArgumentException("Log type is required.")
        val body = JSONObject().apply {
            put("log_type", cleanType)
            put("retention_days", retentionDays.coerceAtLeast(0))
            put("archive_before_delete", archiveBeforeDelete)
            if (id?.isNotBlank() == true) put("id", id.trim())
        }
        val res = phpPostJson(context, "/api/admin/security/audit-retention", body)
        val json = JSONObject(res.getOrElse { "{}" })
        Result.success(AdminPanelManager.AuditRetentionPolicy(
            id = json.optString("id").takeIf { it.isNotBlank() },
            logType = json.optString("log_type", json.optString("logType", cleanType)),
            retentionDays = json.optInt("retention_days", json.optInt("retentionDays", retentionDays.coerceAtLeast(0))),
            archiveBeforeDelete = json.optBoolean("archive_before_delete", json.optBoolean("archiveBeforeDelete", archiveBeforeDelete)),
            createdAt = json.optString("created_at").takeIf { it.isNotBlank() },
            updatedAt = json.optString("updated_at").takeIf { it.isNotBlank() },
        ))
    } catch (ex: Exception) {
        Log.e(TAG, "saveAuditRetention failed", ex)
        Result.failure(ex)
    }
}
