package com.bseb.revisionnotes

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

internal fun MainActivity.bridgeOpenInternetConnectivityPanel() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        suppressExamFocusViolationForPicker = true
        runCatching {
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY)
            } else {
                Intent(Settings.ACTION_WIRELESS_SETTINGS)
            }
            startActivity(intent)
        }.onFailure {
            runCatching { startActivity(Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS)) }
        }
    }
}

internal fun MainActivity.bridgeToggleDndMode() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        if (nm != null && nm.isNotificationPolicyAccessGranted) {
            runCatching {
                val current = nm.currentInterruptionFilter
                val isActive = current != NotificationManager.INTERRUPTION_FILTER_ALL &&
                    current != NotificationManager.INTERRUPTION_FILTER_UNKNOWN
                if (isActive) {
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
                    dndModifiedForExam = false
                } else {
                    previousDndFilter = current
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS)
                    dndModifiedForExam = true
                }
            }
            val envJson = buildExamEnvironmentStatusJson()
            broadcastJsEvent(
                "if (typeof window.onNativeExamEnvStatus === 'function') window.onNativeExamEnvStatus(${JSONObject.quote(envJson)});"
            )
            dispatchNativeBridgeEvent("PROTECTION_STATE_CHANGED", envJson)
        } else {
            suppressExamFocusViolationForPicker = true
            runCatching {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            }
        }
    }
}

internal fun MainActivity.bridgeEnableDndNow() {
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        if (nm != null && nm.isNotificationPolicyAccessGranted) {
            runCatching {
                if (!dndModifiedForExam) {
                    previousDndFilter = nm.currentInterruptionFilter
                }
                nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS)
                dndModifiedForExam = true
            }
            val envJson = buildExamEnvironmentStatusJson()
            broadcastJsEvent(
                "if (typeof window.onNativeExamEnvStatus === 'function') window.onNativeExamEnvStatus(${JSONObject.quote(envJson)});"
            )
            dispatchNativeBridgeEvent("PROTECTION_STATE_CHANGED", envJson)
        } else {
            suppressExamFocusViolationForPicker = true
            runCatching {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            }
        }
    }
}

internal fun MainActivity.bridgeEvaluateSubjectiveAnswer(
    callbackId: String?,
    questionText: String?,
    studentAnswer: String?,
    modelPointsJson: String?,
    maxMarks: Int
) {
    val host = this
    val safeCb = callbackId.orEmpty().ifBlank { "subj_eval" }
    val safeMax = maxMarks.coerceIn(1, 10)
    val pointsList = runCatching {
        val arr = JSONArray(modelPointsJson.orEmpty().ifBlank { "[]" })
        List(arr.length()) { i -> arr.optString(i, "").trim() }.filter { it.isNotEmpty() }
    }.getOrDefault(emptyList())

    lifecycleScope.launch {
        val useSmallAi = OfflineAiTutorEngine.isSmallModelReady(host)
        val resultObj = if (useSmallAi) {
            OfflineAiTutorEngine.evaluateSubjectiveWithSmallAi(
                context = host,
                questionText = questionText.orEmpty(),
                studentAnswer = studentAnswer.orEmpty(),
                modelPoints = pointsList,
                maxMarks = safeMax
            )
        } else {
            null
        }
        val payload = (resultObj ?: JSONObject().apply {
            put("engine", "rubric_fallback")
        }).toString()
        broadcastJsEvent(
            "if (window.onNativeSubjectiveEvalResult) window.onNativeSubjectiveEvalResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(payload)});"
        )
    }
}

internal fun MainActivity.bridgeFetchOfficialBsebNotices(): String =
    defaultOfficialBsebNoticesJson()

internal fun MainActivity.bridgeFetchOfficialBsebNoticesAsync(callbackId: String?) {
    val safeCb = callbackId.orEmpty().trim()
    lifecycleScope.launch(Dispatchers.IO) {
        val json = try {
            fetchOrFallbackBsebNoticesJson()
        } catch (ex: Exception) {
            Log.w("WebAppBridge", "Falling back to cached BSEB 2027 notices", ex)
            defaultOfficialBsebNoticesJson()
        }
        withContext(Dispatchers.Main) {
            if (isFinishing || isDestroyed) return@withContext
            broadcastJsEvent(
                "if (window.onNativeOfficialBsebNoticesResult) window.onNativeOfficialBsebNoticesResult(${JSONObject.quote(safeCb)}, ${JSONObject.quote(json)});"
            )
        }
    }
}

internal fun MainActivity.bridgeApplyOtaUpdate() {
    val host = this
    lifecycleScope.launch(Dispatchers.IO) {
        val res = OtaBundleManager.checkAndSyncOtaBundle(host, forceRefresh = true)
        val payload = JSONObject().apply {
            put("status", res.status.name)
            put("message", res.message)
            put("bundleVersion", res.bundleVersion)
            put("updatedFileCount", res.updatedFileCount)
        }.toString()
        withContext(Dispatchers.Main) {
            if (isFinishing || isDestroyed) return@withContext
            if (res.status == OtaSyncResult.Status.UPDATED) {
                reloadAllPortalsAfterOtaUpdate(res.bundleVersion, res.message)
            } else {
                Toast.makeText(host, res.message, Toast.LENGTH_SHORT).show()
            }
            broadcastJsEvent("if (window.onNativeOtaResult) window.onNativeOtaResult(${JSONObject.quote(payload)});")
            dispatchNativeBridgeEvent("OTA_UPDATE_RESULT", payload)
        }
    }
}

internal fun MainActivity.bridgeDownloadClassBundle(bundleId: String?, baseUrl: String?, catalogVersion: String?, filesJson: String?) {
    val host = this
    val safeBundleId = bundleId.orEmpty().trim()
    if (safeBundleId.isBlank()) return
    lifecycleScope.launch(Dispatchers.IO) {
        val result = ClassBundleManager.downloadBundle(
            host,
            safeBundleId,
            baseUrl.orEmpty().trim(),
            catalogVersion.orEmpty().trim(),
            filesJson.orEmpty()
        ) { done, total, bytesDone, failed, path ->
            val payload = JSONObject().apply {
                put("done", done)
                put("total", total)
                put("bytesDone", bytesDone)
                put("failed", failed)
                put("path", path)
            }.toString()
            host.runOnUiThread {
                if (!host.isFinishing && !host.isDestroyed) {
                    broadcastJsEvent("if (window.onNativeBundleProgress) window.onNativeBundleProgress(${JSONObject.quote(payload)});")
                }
            }
        }
        val payload = result.toString()
        withContext(Dispatchers.Main) {
            if (isFinishing || isDestroyed) return@withContext
            broadcastJsEvent("if (window.onNativeBundleDone) window.onNativeBundleDone(${JSONObject.quote(payload)});")
        }
    }
}

internal fun MainActivity.bridgeDownloadOfflineAiModel(action: String?, tierId: String?) {
    val host = this
    val cmd = action.orEmpty().trim().lowercase(Locale.US).ifBlank { "download" }
    val resolvedTier = AiModelTier.fromId(tierId?.takeIf { it.isNotBlank() } ?: AppPreferences.getAiModelTier(host))
    if (!tierId.isNullOrBlank()) {
        OfflineAiTutorEngine.setSelectedTier(host, resolvedTier)
    }
    when (cmd) {
        "pause" -> {
            OfflineAiTutorEngine.pauseDownload()
            pushAiModelStatusToWebViews()
        }
        "remove" -> {
            lifecycleScope.launch(Dispatchers.IO) {
                OfflineAiTutorEngine.removeModel(host)
                withContext(Dispatchers.Main) {
                    pushAiModelStatusToWebViews()
                    FloatingAiTutorService.refreshThemeIfRunning(host)
                    Toast.makeText(
                        host,
                        "Offline AI model removed · Rule-Based Tutor active.",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
        "status" -> {
            pushAiModelStatusToWebViews()
        }
        else -> {
            lifecycleScope.launch {
                val res = OfflineAiTutorEngine.startOrResumeDownload(host, resolvedTier) {
                    runOnUiThread {
                        if (!isFinishing && !isDestroyed) {
                            pushAiModelStatusToWebViews()
                        }
                    }
                }
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        pushAiModelStatusToWebViews()
                        FloatingAiTutorService.refreshThemeIfRunning(host)
                        res.onFailure { err ->
                            Toast.makeText(
                                host,
                                "AI model download paused/failed: ${err.localizedMessage ?: "Network error"}",
                                Toast.LENGTH_LONG
                            ).show()
                        }
                    }
                }
            }
        }
    }
}

internal fun MainActivity.bridgeGenerateAiResponse(prompt: String?, contextJson: String?): String {
    val host = this
    val ctxObj = runCatching { JSONObject(contextJson.orEmpty().ifBlank { "{}" }) }.getOrNull()
    val mediumPref = ctxObj?.optString("medium", "").orEmpty().trim().lowercase(Locale.US)
    val resolvedMedium = when (mediumPref) {
        "en", "english" -> StudyMedium.ENGLISH
        "hi", "hindi" -> StudyMedium.HINDI
        else -> AppPreferences.getStudyMedium(host)
    }
    val reqId = ctxObj?.optString("requestId", "ai_prompt").orEmpty().ifBlank { "ai_prompt" }
    val subject = ctxObj?.optString("subject", "").orEmpty().trim()
    val chapter = ctxObj?.optString("chapter", "").orEmpty().trim()
    val enrichedPrompt = buildString {
        if (subject.isNotBlank()) append("Subject: ").append(subject).append('\n')
        if (chapter.isNotBlank()) append("Chapter: ").append(chapter).append('\n')
        append(prompt.orEmpty())
    }.trim()
    lifecycleScope.launch(Dispatchers.IO) {
        try {
            val explanation = OfflineAiTutorEngine.explainInAasanBhasha(
                context = host,
                rawText = enrichedPrompt,
                medium = resolvedMedium
            )
            val payload = JSONObject().apply {
                put("requestId", reqId)
                put("response", explanation)
            }.toString()
            dispatchNativeBridgeEvent("AI_RESPONSE_RESULT", payload)
        } catch (_: Exception) {
            val payload = JSONObject().apply {
                put("requestId", reqId)
                put("response", "")
            }.toString()
            dispatchNativeBridgeEvent("AI_RESPONSE_RESULT", payload)
        }
    }
    return ""
}

internal fun MainActivity.bridgeExplainInAasanBhasha(inputText: String?, mediumCode: String?, requestId: String?) {
    val host = this
    val resolvedMedium = when (mediumCode.orEmpty().trim().lowercase(Locale.US)) {
        "en", "english" -> StudyMedium.ENGLISH
        "hi", "hindi" -> StudyMedium.HINDI
        else -> AppPreferences.getStudyMedium(host)
    }
    lifecycleScope.launch {
        val explanation = OfflineAiTutorEngine.explainInAasanBhasha(
            context = host,
            rawText = inputText.orEmpty(),
            medium = resolvedMedium
        )
        val quotedId = JSONObject.quote(requestId.orEmpty())
        val quotedAns = JSONObject.quote(explanation)
        broadcastJsEvent("if (window.onAasanBhashaResult) window.onAasanBhashaResult($quotedId, $quotedAns);")
    }
}

internal fun MainActivity.bridgeSpeakText(text: String?, langCode: String?, rate: Float) {
    val host = this
    val safeText = text.orEmpty().trim()
    if (safeText.isBlank()) {
        OfflineTtsManager.stop()
        broadcastJsEvent("if (window.onNativeTtsState) window.onNativeTtsState(false);")
        return
    }
    val safeRate = if (rate in 0.75f..1.75f) rate else AppPreferences.getTtsSpeechRate(host)
    OfflineTtsManager.speak(host, safeText, langCode.orEmpty(), safeRate) { playing ->
        broadcastJsEvent("if (window.onNativeTtsState) window.onNativeTtsState(${if (playing) "true" else "false"});")
    }
}

internal fun MainActivity.bridgeSetFloatingAiBubbleEnabled(enabled: Boolean) {
    val host = this
    runOnUiThread {
        if (isFinishing || isDestroyed) return@runOnUiThread
        runUiSafely("Toggle Floating AI Bubble") {
            if (enabled) {
                if (!Settings.canDrawOverlays(host)) {
                    pendingFloatingTutorText = ""
                    Toast.makeText(
                        host,
                        "Allow 'Display over other apps' to show the Floating AI Bubble.",
                        Toast.LENGTH_LONG
                    ).show()
                    val intent = Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                    overlayPermissionLauncher.launch(intent)
                } else {
                    AppPreferences.setFloatingAiBubbleEnabled(host, true)
                    FloatingAiTutorService.start(host, "")
                    pushNativeStateToWebViews()
                }
            } else {
                AppPreferences.setFloatingAiBubbleEnabled(host, false)
                FloatingAiTutorService.stop(host)
                pushNativeStateToWebViews()
            }
        }
    }
}
