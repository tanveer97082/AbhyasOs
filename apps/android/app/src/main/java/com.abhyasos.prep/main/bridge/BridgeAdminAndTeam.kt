package com.abhyasos.prep

import androidx.lifecycle.lifecycleScope
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import java.util.Locale
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

internal fun MainActivity.bridgeAdminFetchSystemHealth(callbackId: String?) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_system_health" }
    lifecycleScope.launch {
        val result = AdminPanelManager.fetchSystemHealth(host)
        val resJson: String = result.fold(
            onSuccess = {
                org.json.JSONObject()
                    .put("ok", true)
                    .put("checkedAt", it.checkedAt)
                    .put("requestId", it.requestId)
                    .put("checks", org.json.JSONArray(it.checks.map { c ->
                        org.json.JSONObject()
                            .put("name", c.name)
                            .put("status", c.status)
                            .put("latencyMs", c.latencyMs)
                            .apply { if (c.detail != null) put("detail", c.detail) }
                    }))
                    .toString()
            },
            onFailure = {
                org.json.JSONObject()
                    .put("ok", false)
                    .put("error", it.message ?: "System health fetch failed")
                    .toString()
            }
        )
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminSystemHealthResult) window.onNativeAdminSystemHealthResult(${org.json.JSONObject.quote(safeCb)}, ${org.json.JSONObject.quote(resJson)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminFetchJobStatus(callbackId: String?) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_jobs" }
    lifecycleScope.launch {
        val result = AdminPanelManager.fetchJobStatus(host)
        val resJson: String = result.fold(
            onSuccess = {
                org.json.JSONObject()
                    .put("ok", true)
                    .put("jobs", org.json.JSONArray(it.jobs.map { j ->
                        org.json.JSONObject()
                            .put("name", j.name)
                            .put("status", j.status)
                            .put("lastRun", j.lastRun ?: org.json.JSONObject.NULL)
                            .put("lastFinished", j.lastFinished ?: org.json.JSONObject.NULL)
                            .put("retries", j.retries)
                            .put("lastError", j.lastError ?: org.json.JSONObject.NULL)
                            .put("nextRun", j.nextRun ?: org.json.JSONObject.NULL)
                            .apply { if (j.alert != null) put("alert", j.alert) }
                    }))
                    .toString()
            },
            onFailure = {
                org.json.JSONObject()
                    .put("ok", false)
                    .put("error", it.message ?: "Job status fetch failed")
                    .toString()
            }
        )
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminJobStatusResult) window.onNativeAdminJobStatusResult(${org.json.JSONObject.quote(safeCb)}, ${org.json.JSONObject.quote(resJson)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminFetchBackupStatus(callbackId: String?) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_backup_status" }
    lifecycleScope.launch {
        val result = AdminPanelManager.fetchBackupStatus(host)
        val resJson: String = result.fold(
            onSuccess = {
                org.json.JSONObject()
                    .put("ok", true)
                    .put("status", it.status)
                    .put("path", it.path ?: org.json.JSONObject.NULL)
                    .put("sizeBytes", it.sizeBytes ?: org.json.JSONObject.NULL)
                    .put("lastTime", it.lastTime ?: org.json.JSONObject.NULL)
                    .put("encrypted", it.encrypted ?: org.json.JSONObject.NULL)
                    .put("integrityCheck", it.integrityCheck ?: org.json.JSONObject.NULL)
                    .put("recoveryTimeMs", it.recoveryTimeMs ?: org.json.JSONObject.NULL)
                    .put("outcome", it.outcome ?: org.json.JSONObject.NULL)
                    .toString()
            },
            onFailure = {
                org.json.JSONObject()
                    .put("ok", false)
                    .put("error", it.message ?: "Backup status fetch failed")
                    .toString()
            }
        )
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminBackupStatusResult) window.onNativeAdminBackupStatusResult(${org.json.JSONObject.quote(safeCb)}, ${org.json.JSONObject.quote(resJson)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminTriggerBackup(callbackId: String?) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_trigger_backup" }
    lifecycleScope.launch {
        val result = AdminPanelManager.triggerBackup(host)
        val resJson: String = result.fold(
            onSuccess = {
                org.json.JSONObject()
                    .put("ok", true)
                    .put("message", "Backup triggered.")
                    .toString()
            },
            onFailure = {
                org.json.JSONObject()
                    .put("ok", false)
                    .put("error", it.message ?: "Failed to trigger backup")
                    .toString()
            }
        )
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminTriggerBackupResult) window.onNativeAdminTriggerBackupResult(${org.json.JSONObject.quote(safeCb)}, ${org.json.JSONObject.quote(resJson)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminFetchDashboard() {
    val host = this
    lifecycleScope.launch {
        val result = AdminPanelManager.fetchDashboardData(host)
        val payload = result.getOrElse {
            JSONObject().put(
                "error",
                AdminPanelManager.formatFirestoreErrorForUi(
                    it,
                    "Failed to load admin data"
                )
            ).toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminData) window.onNativeAdminData(${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminInspectStudent(uid: String?) {
    val host = this
    lifecycleScope.launch {
        val result = AdminPanelManager.inspectStudentVault(host, uid.orEmpty())
        val payload = result.getOrElse {
            JSONObject().put(
                "error",
                AdminPanelManager.formatFirestoreErrorForUi(
                    it,
                    "Failed to load student vault"
                )
            ).toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminStudentVault) window.onNativeAdminStudentVault(${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminUpdateUserRole(uid: String?, role: String?) {
    val host = this
    lifecycleScope.launch {
        val result = AdminPanelManager.updateUserRole(host, uid.orEmpty(), role.orEmpty())
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("User role updated.")
                bridgeAdminFetchDashboard()
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(
                    AdminPanelManager.formatFirestoreErrorForUi(
                        it,
                        "Failed to update role"
                    )
                )
            }
        }
    }
}

internal fun MainActivity.bridgeAdminCreateDemoAccount(payloadJson: String?) {
    val host = this
    lifecycleScope.launch {
        val obj = runCatching { JSONObject(payloadJson.orEmpty()) }.getOrDefault(JSONObject())
        val result = AdminPanelManager.createDemoAccount(
            context = host,
            name = obj.optString("name", "Demo Student"),
            email = obj.optString("email", ""),
            password = obj.optString("password", ""),
            role = obj.optString("role", "student"),
            classLevel = obj.optString("classLevel", "12"),
            board = obj.optString("board", "BSEB"),
            medium = obj.optString("medium", "en")
        )
        val replyJson = result.getOrElse { err ->
            JSONObject()
                .put("ok", false)
                .put("error", AdminPanelManager.formatFirestoreErrorForUi(err, err.message ?: "Failed to create demo account"))
        }.toString()
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminDemoAccountResult) window.onNativeAdminDemoAccountResult(${JSONObject.quote(replyJson)});"
            )
            if (result.isSuccess) {
                bridgeAdminFetchDashboard()
            }
        }
    }
}

internal fun MainActivity.bridgeAdminUpdateCrashStatus(reportId: String?, status: String?) {
    val host = this
    lifecycleScope.launch {
        val result = AdminPanelManager.updateCrashStatus(host, reportId.orEmpty(), status.orEmpty())
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                bridgeAdminFetchDashboard()
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Failed to update status")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminEndLiveTest(testId: String?) {
    val host = this
    lifecycleScope.launch {
        val result = AdminPanelManager.endLiveTest(host, testId.orEmpty())
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Live test band kar diya gaya!")
                bridgeAdminFetchDashboard()
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Could not end live test")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminPublishLiveTest(payloadJson: String?) {
    val host = this
    lifecycleScope.launch {
        val obj = runCatching { JSONObject(payloadJson.orEmpty()) }.getOrDefault(JSONObject())
        val result = AdminPanelManager.publishLiveTest(
            context = host,
            title = obj.optString("title"),
            subjectId = obj.optString("subjectId", "biology"),
            pattern = obj.optString("pattern", "70m"),
            durationMinutes = obj.optInt("durationMinutes", 60)
        )
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Live test launched.")
                bridgeAdminFetchDashboard()
                val commJson = FirebaseCommunityStore.fetchLiveCommunityState(host).toString()
                host.broadcastJsEvent(
                    "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('admin_sync', ${JSONObject.quote(commJson)});"
                )
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Failed to launch live test")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminPublishBroadcast(payloadJson: String?) {
    val host = this
    lifecycleScope.launch {
        val obj = runCatching { JSONObject(payloadJson.orEmpty()) }.getOrDefault(JSONObject())
        val active = obj.optBoolean("active", true)
        val result = AdminPanelManager.publishBroadcastNotice(
            context = host,
            title = obj.optString("title"),
            message = obj.optString("message"),
            active = active
        )
        result.onSuccess {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(if (active) "Admin notification sabhi users ko bhej di gayi!" else "Broadcast notice band kar diya gaya!")
                bridgeAdminFetchDashboard()
                val commJson = FirebaseCommunityStore.fetchLiveCommunityState(host).toString()
                host.broadcastJsEvent(
                    "if (window.onNativeCommunityStateResult) window.onNativeCommunityStateResult('admin_sync', ${JSONObject.quote(commJson)});"
                )
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Failed to publish notification")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminSaveQuestionOverride(payloadJson: String?) {
    val host = this
    lifecycleScope.launch {
        val result = AdminPanelManager.saveQuestionOverride(host, payloadJson.orEmpty())
        result.onSuccess { overridesJson ->
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError("Question update saved.")
                host.broadcastJsEvent(
                    "if (window.onNativeQuestionOverridesUpdated) window.onNativeQuestionOverridesUpdated(${JSONObject.quote(overridesJson)});"
                )
                bridgeAdminFetchDashboard()
            }
        }.onFailure {
            if (!host.isFinishing && !host.isDestroyed) {
                host.showActionError(it.message ?: "Failed to save question")
            }
        }
    }
}

internal fun MainActivity.bridgeSubmitUninstallRequest(reason: String?) {
    val host = this
    lifecycleScope.launch {
        val result = AdminPanelManager.submitOwnUninstallRequest(host, reason.orEmpty())
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("error", it.message ?: "Failed to submit uninstall request")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeUninstallLockUpdate) window.onNativeUninstallLockUpdate(${JSONObject.quote(payload)});"
            )
            result.onSuccess {
                host.showActionError("Uninstall approval request bhej diya gaya!")
            }.onFailure {
                host.showActionError(it.message ?: "Failed to submit uninstall request")
            }
        }
    }
}

internal fun MainActivity.bridgeFetchOwnUninstallLock() {
    val host = this
    lifecycleScope.launch {
        val result = AdminPanelManager.fetchOwnUninstallLock(host)
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("error", it.message ?: "Failed to load uninstall lock status")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeUninstallLockUpdate) window.onNativeUninstallLockUpdate(${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeFetchAppConfig(docId: String?, callbackId: String?) {
    val host = this
    val safeDocId = docId.orEmpty().trim().take(64)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "app_config" }
    lifecycleScope.launch {
        val result = AdminPanelManager.fetchAppConfigPublic(host, safeDocId)
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("error", it.message ?: "Failed to load app config")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAppConfigResult) window.onNativeAppConfigResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(safeDocId)}, ${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminListCollection(collectionName: String?, callbackId: String?) {
    val host = this
    val safeCol = collectionName.orEmpty().trim().take(64)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_col" }
    lifecycleScope.launch {
        val result = AdminPanelManager.listCollection(host, safeCol)
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("collection", safeCol)
                .put("error", it.message ?: "Failed to load collection")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminCollectionResult) window.onNativeAdminCollectionResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(safeCol)}, ${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminUpsertDoc(relDocPath: String?, payloadJson: String?, callbackId: String?) {
    val host = this
    val safePath = relDocPath.orEmpty().trim().take(160)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_write" }
    lifecycleScope.launch {
        val result = AdminPanelManager.upsertDoc(host, safePath, payloadJson.orEmpty())
        val resJson = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("path", safePath)
                .put("error", it.message ?: "Failed to update document")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminWriteResult) window.onNativeAdminWriteResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(safePath)}, ${JSONObject.quote(resJson)});"
            )
            result.onSuccess {
                host.showActionError("Document update saved.")
                bridgeAdminFetchDashboard()
            }.onFailure {
                host.showActionError(it.message ?: "Failed to update document")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminResolveUninstallRequest(uid: String?, approve: Boolean, callbackId: String?) {
    val host = this
    val safeUid = uid.orEmpty().trim().take(128)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_uninstall" }
    val relPath = "uninstall_requests/$safeUid"
    lifecycleScope.launch {
        val result = AdminPanelManager.resolveUninstallRequest(host, safeUid, approve)
        val resJson = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("uid", safeUid)
                .put("error", it.message ?: "Failed to update uninstall request")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminWriteResult) window.onNativeAdminWriteResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(relPath)}, ${JSONObject.quote(resJson)});"
            )
            result.onSuccess {
                host.showActionError(
                    if (approve) "Uninstall request approved." else "Uninstall request rejected."
                )
                bridgeAdminFetchDashboard()
            }.onFailure {
                host.showActionError(it.message ?: "Failed to update uninstall request")
            }
        }
    }
}

internal fun MainActivity.bridgeAdminFetchCustomRoles(callbackId: String?) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "custom_roles" }
    lifecycleScope.launch {
        val result = AdminPanelManager.fetchCustomRolesAndPolicy(host)
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("error", it.message ?: "Failed to load custom roles")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeCustomRolesResult) window.onNativeCustomRolesResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload)});"
            )
        }
    }
}


internal fun MainActivity.bridgeAdminFetchChapterNotes(classId: String?, subjectId: String?, chapterId: Int, callbackId: String?) {
    val host = this
    val safeClass = classId.orEmpty().trim().take(64).ifBlank { "class12" }
    val safeSubject = subjectId.orEmpty().trim().take(64).ifBlank { "physics" }
    val safeChapterId = chapterId.coerceIn(1, 200)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_chapter_notes" }
    lifecycleScope.launch {
        val result = AdminPanelManager.fetchChapterNotes(host, safeClass, safeSubject, safeChapterId)
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("op", "fetch")
                .put("error", AdminPanelManager.formatFirestoreErrorForUi(it, "Failed to load chapter notes"))
                .put("detail", it.message ?: "Failed to load chapter notes")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminChapterNotesResult) window.onNativeAdminChapterNotesResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminSaveChapterNotes(payloadJson: String?, callbackId: String?) {
    val host = this
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_chapter_notes" }
    lifecycleScope.launch {
        val result = AdminPanelManager.saveChapterNotes(host, payloadJson.orEmpty())
        val payload = result.getOrElse {
            JSONObject()
                .put("ok", false)
                .put("op", "save")
                .put("error", AdminPanelManager.formatFirestoreErrorForUi(it, "Failed to save chapter notes"))
                .put("detail", it.message ?: "Failed to save chapter notes")
                .toString()
        }
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminChapterNotesResult) window.onNativeAdminChapterNotesResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload)});"
            )
            result.onSuccess {
                host.showActionError("Chapter notes save ho gaye!")
            }.onFailure {
                host.showActionError(it.message ?: "Failed to save chapter notes")
            }
        }
    }
}


internal fun MainActivity.bridgeAdminFetchContentStatus(classId: String?, subjectId: String?, chapterId: Int, callbackId: String?) {
    val host = this
    val safeClass = classId.orEmpty().trim().take(64).ifBlank { "class12" }
    val safeSubject = subjectId.orEmpty().trim().take(64).ifBlank { "physics" }
    val safeChapterId = chapterId.coerceIn(1, 200)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_content_status" }
    lifecycleScope.launch {
        val result = AdminPanelManager.fetchContentStatus(host, safeClass, safeSubject, safeChapterId)
        val payload: String = result.fold(
            onSuccess = { st ->
                JSONObject()
                    .put("ok", true)
                    .put("status", st.status)
                    .put("publishAt", st.publishAt ?: JSONObject.NULL)
                    .put("class", st.classId)
                    .put("subject", st.subjectId)
                    .put("chapterId", st.chapterId)
                    .put("titleEnglish", st.titleEnglish)
                    .put("titleHindi", st.titleHindi)
                    .put("overview", st.overview)
                    .put("version", st.version)
                    .put("updatedAt", st.updatedAt)
                    .toString()
            },
            onFailure = {
                JSONObject()
                    .put("ok", false)
                    .put("error", AdminPanelManager.formatFirestoreErrorForUi(it, "Failed to load content status"))
                    .put("detail", it.message ?: "Failed to load content status")
                    .toString()
            }
        )
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminContentStatusResult) window.onNativeAdminContentStatusResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload)});"
            )
        }
    }
}

internal fun MainActivity.bridgeAdminUpdateContentStatus(
    classId: String?,
    subjectId: String?,
    chapterId: Int,
    newStatus: String?,
    publishAt: String?,
    callbackId: String?
) {
    val host = this
    val safeClass = classId.orEmpty().trim().take(64).ifBlank { "class12" }
    val safeSubject = subjectId.orEmpty().trim().take(64).ifBlank { "physics" }
    val safeChapterId = chapterId.coerceIn(1, 200)
    val safeNewStatus = newStatus.orEmpty().trim().lowercase(Locale.US)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "admin_content_status_update" }
    lifecycleScope.launch {
        val result = AdminPanelManager.updateContentStatus(
            context = host,
            classId = safeClass,
            subjectId = safeSubject,
            chapterId = safeChapterId,
            newStatus = safeNewStatus,
            publishAt = publishAt?.trim()
        )
        val resJson: String = result.fold(
            onSuccess = {
                JSONObject()
                    .put("ok", true)
                    .put("status", safeNewStatus)
                    .toString()
            },
            onFailure = {
                JSONObject()
                    .put("ok", false)
                    .put("error", AdminPanelManager.formatFirestoreErrorForUi(it, "Failed to update content status"))
                    .put("detail", it.message ?: "Failed to update content status")
                    .toString()
            }
        )
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onNativeAdminContentStatusUpdateResult) window.onNativeAdminContentStatusUpdateResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(resJson)});"
            )
            result.onSuccess {
                host.showActionError("Content status updated.")
            }.onFailure {
                host.showActionError(it.message ?: "Failed to update content status")
            }
        }
    }
}


private fun teamJsonValue(v: Any?): Any? {
    return when (v) {
        is JSONObject -> teamJsonToMap(v)
        is JSONArray -> (0 until v.length()).map { idx -> teamJsonValue(v.get(idx)) }
        JSONObject.NULL -> null
        else -> v
    }
}

private fun teamJsonToMap(obj: JSONObject): MutableMap<String, Any?> {
    val out = mutableMapOf<String, Any?>()
    for (key in obj.keys()) {
        out[key] = teamJsonValue(obj.get(key))
    }
    return out
}

internal fun MainActivity.bridgeTeamDocUpsert(collectionName: String?, docId: String?, payloadJson: String?, callbackId: String?) {
    val host = this
    val safeCol = collectionName.orEmpty().trim().take(48)
    val safeDoc = docId.orEmpty().trim().take(64)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "team_doc" }
    fun reply(payload: JSONObject) {
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onTeamRoomResult) window.onTeamRoomResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload.toString())});"
            )
        }
    }
    if ((safeCol != "exam_rooms" && safeCol != "question_reports") || safeDoc.isEmpty()) {
        reply(JSONObject().put("ok", false).put("error", "bad team doc path"))
        return
    }
    lifecycleScope.launch {
        try {
            val data = teamJsonToMap(JSONObject(payloadJson.orEmpty()))
            FirebaseFirestore.getInstance().collection(safeCol).document(safeDoc)
                .set(data, SetOptions.merge())
                .addOnSuccessListener {
                    reply(JSONObject().put("ok", true).put("code", safeDoc))
                }
                .addOnFailureListener { e ->
                    reply(JSONObject().put("ok", false).put("error", e.message ?: "team doc write failed"))
                }
        } catch (e: Exception) {
            reply(JSONObject().put("ok", false).put("error", e.message ?: "team doc write failed"))
        }
    }
}

internal fun MainActivity.bridgeTeamRoomFetch(code: String?, callbackId: String?) {
    val host = this
    val safeCode = code.orEmpty().trim().take(32)
    val safeCb = callbackId.orEmpty().trim().take(64).ifBlank { "team_room" }
    fun reply(payload: JSONObject) {
        if (!host.isFinishing && !host.isDestroyed) {
            host.broadcastJsEvent(
                "if (window.onTeamRoomResult) window.onTeamRoomResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload.toString())});"
            )
        }
    }
    if (safeCode.isEmpty()) {
        reply(JSONObject().put("ok", false).put("error", "bad code"))
        return
    }
    lifecycleScope.launch {
        try {
            FirebaseFirestore.getInstance().collection("exam_rooms").document(safeCode)
                .get()
                .addOnSuccessListener { snap ->
                    val payload = JSONObject().put("ok", true).put("exists", snap.exists())
                    if (snap.exists()) {
                        payload.put("room", JSONObject(snap.data ?: emptyMap<String, Any>()))
                    }
                    reply(payload)
                }
                .addOnFailureListener { e ->
                    reply(JSONObject().put("ok", false).put("error", e.message ?: "room fetch failed"))
                }
        } catch (e: Exception) {
            reply(JSONObject().put("ok", false).put("error", e.message ?: "room fetch failed"))
        }
    }
}
