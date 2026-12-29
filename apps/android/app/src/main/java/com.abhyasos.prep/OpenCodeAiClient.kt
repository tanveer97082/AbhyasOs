package com.abhyasos.prep

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale

/**
 * Curated OpenAI-compatible provider presets for OpenCode BYO API Key mode.
 */
enum class OpenCodeProviderPreset(
    val id: String,
    val labelEn: String,
    val labelHi: String,
    val defaultBaseUrl: String,
    val defaultModel: String,
    val suggestedModels: List<String>
) {
    OPENCODE_ZEN(
        id = "opencode_zen",
        labelEn = "OpenCode Zen",
        labelHi = "OpenCode Zen",
        defaultBaseUrl = "https://opencode.ai/zen/v1",
        defaultModel = "qwen3-coder",
        suggestedModels = listOf(
            "qwen3-coder",
            "claude-sonnet-4-5",
            "gpt-5-nano",
            "deepseek-r1",
            "grok-code"
        )
    ),
    OPENROUTER(
        id = "openrouter",
        labelEn = "OpenRouter",
        labelHi = "OpenRouter",
        defaultBaseUrl = "https://openrouter.ai/api/v1",
        defaultModel = "deepseek/deepseek-r1:free",
        suggestedModels = listOf(
            "deepseek/deepseek-r1:free",
            "meta-llama/llama-3.3-70b-instruct:free",
            "google/gemini-2.0-flash-exp:free",
            "qwen/qwen-2.5-72b-instruct:free",
            "mistralai/mistral-small-3.1-24b-instruct:free"
        )
    ),
    GEMINI(
        id = "gemini",
        labelEn = "Google Gemini (OpenAI API)",
        labelHi = "Google Gemini (OpenAI API)",
        defaultBaseUrl = "https://generativelanguage.googleapis.com/v1beta/openai",
        defaultModel = "gemini-2.5-flash",
        suggestedModels = listOf(
            "gemini-2.5-flash",
            "gemini-2.0-flash",
            "gemini-2.5-pro"
        )
    ),
    OPENAI(
        id = "openai",
        labelEn = "OpenAI",
        labelHi = "OpenAI",
        defaultBaseUrl = "https://api.openai.com/v1",
        defaultModel = "gpt-4o-mini",
        suggestedModels = listOf("gpt-4o-mini", "gpt-4o", "o4-mini")
    ),
    GROQ(
        id = "groq",
        labelEn = "Groq (Ultra-Fast)",
        labelHi = "Groq (अल्ट्रा-फ़ास्ट)",
        defaultBaseUrl = "https://api.groq.com/openai/v1",
        defaultModel = "llama-3.3-70b-versatile",
        suggestedModels = listOf(
            "llama-3.3-70b-versatile",
            "llama-3.1-8b-instant",
            "qwen-qwq-32b"
        )
    ),
    CUSTOM(
        id = "custom",
        labelEn = "Custom OpenAI-Compatible",
        labelHi = "कस्टम OpenAI-Compatible",
        defaultBaseUrl = "",
        defaultModel = "",
        suggestedModels = emptyList()
    );

    companion object {
        fun fromId(raw: String?): OpenCodeProviderPreset {
            val clean = raw.orEmpty().trim().lowercase(Locale.US)
            return entries.firstOrNull { it.id == clean } ?: OPENCODE_ZEN
        }
    }
}

data class OpenCodeConfigSnapshot(
    val enabled: Boolean,
    val providerId: String,
    val baseUrl: String,
    val model: String,
    val hasApiKey: Boolean,
    val apiKeyMask: String,
    val preferOnline: Boolean
) {
    val isReady: Boolean
        get() = enabled && hasApiKey && baseUrl.startsWith("https://", ignoreCase = true) && model.isNotBlank()
}

data class OpenCodeChatMessage(
    val role: String, // "user" or "assistant"
    val content: String
)

data class OpenCodeReply(
    val text: String,
    val model: String,
    val latencyMs: Long
)

/**
 * Encrypted BYO API Key client for OpenCode / OpenAI-compatible online AI providers.
 *
 * Security:
 * - API key is stored only in Android Keystore-backed [EncryptedAuthPrefs].
 * - HTTPS-only transport with `instanceFollowRedirects = false`.
 * - Bounded timeouts & response payload size.
 */
object OpenCodeAiClient {

    private const val CONNECT_TIMEOUT_MS = 12_000
    private const val READ_TIMEOUT_MS = 45_000
    private const val MAX_RESPONSE_BYTES = 1024 * 1024

    fun getConfig(context: Context): OpenCodeConfigSnapshot {
        val providerId = AppPreferences.getOpenCodeProviderId(context)
        val preset = OpenCodeProviderPreset.fromId(providerId)
        val rawUrl = AppPreferences.getOpenCodeBaseUrl(context)
        val resolvedUrl = if (rawUrl.isBlank() && preset != OpenCodeProviderPreset.CUSTOM) {
            preset.defaultBaseUrl
        } else {
            rawUrl
        }
        val rawModel = AppPreferences.getOpenCodeModel(context)
        val resolvedModel = if (rawModel.isBlank() && preset != OpenCodeProviderPreset.CUSTOM) {
            preset.defaultModel
        } else {
            rawModel
        }
        val key = EncryptedAuthPrefs.getOpenCodeApiKey(context)
        return OpenCodeConfigSnapshot(
            enabled = AppPreferences.isOpenCodeEnabled(context),
            providerId = preset.id,
            baseUrl = resolvedUrl,
            model = resolvedModel,
            hasApiKey = key.isNotEmpty(),
            apiKeyMask = maskApiKey(key),
            preferOnline = AppPreferences.isOpenCodePreferOnline(context)
        )
    }

    fun saveConfig(
        context: Context,
        enabled: Boolean,
        providerId: String,
        baseUrl: String,
        model: String,
        newApiKeyOrNull: String?,
        clearKey: Boolean = false,
        preferOnline: Boolean = true
    ): Result<OpenCodeConfigSnapshot> {
        val cleanUrl = baseUrl.trim().trimEnd('/')
        if (cleanUrl.isNotEmpty() && !isValidHttpsBaseUrl(cleanUrl)) {
            return Result.failure(IllegalArgumentException("Base URL must start with https://"))
        }
        AppPreferences.setOpenCodeEnabled(context, enabled)
        AppPreferences.setOpenCodeProviderId(context, OpenCodeProviderPreset.fromId(providerId).id)
        AppPreferences.setOpenCodeBaseUrl(context, cleanUrl)
        AppPreferences.setOpenCodeModel(context, model.trim())
        AppPreferences.setOpenCodePreferOnline(context, preferOnline)
        if (clearKey) {
            EncryptedAuthPrefs.clearOpenCodeApiKey(context)
        } else if (!newApiKeyOrNull.isNullOrBlank()) {
            EncryptedAuthPrefs.saveOpenCodeApiKey(context, newApiKeyOrNull.trim())
        }
        return Result.success(getConfig(context))
    }

    fun isConfiguredAndReady(context: Context): Boolean = getConfig(context).isReady

    fun shouldUseOnlineNow(context: Context): Boolean {
        val cfg = getConfig(context)
        return cfg.isReady && cfg.preferOnline && isOnlineAvailable(context)
    }

    fun isOnlineAvailable(context: Context): Boolean {
        return runCatching {
            val cm = context.applicationContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
                ?: return false
            val net = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(net) ?: return false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
        }.getOrDefault(false)
    }

    internal fun maskApiKey(key: String): String {
        val k = key.trim()
        return when {
            k.isEmpty() -> ""
            k.length <= 4 -> "••••"
            else -> "••••${k.takeLast(4)}"
        }
    }

    internal fun isValidHttpsBaseUrl(rawUrl: String): Boolean {
        val trimmed = rawUrl.trim()
        if (!trimmed.startsWith("https://", ignoreCase = true)) return false
        val parsed = runCatching { URL(trimmed) }.getOrNull() ?: return false
        return parsed.protocol.equals("https", ignoreCase = true) && parsed.host.isNotBlank()
    }

    internal fun buildChatCompletionsEndpoint(baseUrl: String): String {
        val clean = baseUrl.trim().trimEnd('/')
        require(isValidHttpsBaseUrl(clean)) { "OpenCode Base URL must be a valid HTTPS URL." }
        return if (clean.endsWith("/chat/completions", ignoreCase = true)) {
            clean
        } else {
            "$clean/chat/completions"
        }
    }

    fun chatCompletion(
        context: Context,
        messages: List<OpenCodeChatMessage>,
        systemPrompt: String,
        temperature: Double = 0.35,
        maxTokens: Int = 1200
    ): Result<OpenCodeReply> {
        val cfg = getConfig(context)
        val apiKey = EncryptedAuthPrefs.getOpenCodeApiKey(context)
        if (!cfg.enabled) {
            return Result.failure(IllegalStateException("OpenCode Online AI is disabled in Settings."))
        }
        if (apiKey.isBlank()) {
            return Result.failure(IllegalStateException("OpenCode API key is not configured."))
        }
        if (cfg.model.isBlank()) {
            return Result.failure(IllegalStateException("Model ID is required."))
        }
        val endpoint = runCatching { buildChatCompletionsEndpoint(cfg.baseUrl) }.getOrElse {
            return Result.failure(it)
        }
        if (messages.isEmpty()) {
            return Result.failure(IllegalArgumentException("Message cannot be empty."))
        }

        val startMs = System.currentTimeMillis()
        var conn: HttpURLConnection? = null
        return try {
            val url = URL(endpoint)
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                doOutput = true
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                instanceFollowRedirects = false
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Authorization", "Bearer $apiKey")
                setRequestProperty("User-Agent", "AbhyasOS-Android/1.0")
                if (cfg.baseUrl.contains("openrouter.ai", ignoreCase = true)) {
                    setRequestProperty("HTTP-Referer", "https://abhyasos.dpdns.org")
                    setRequestProperty("X-Title", "AbhyasOS")
                }
            }

            val msgArr = JSONArray().apply {
                if (systemPrompt.isNotBlank()) {
                    put(JSONObject().apply {
                        put("role", "system")
                        put("content", systemPrompt.take(4000))
                    })
                }
                messages.takeLast(14).forEach { msg ->
                    val role = if (msg.role == "assistant") "assistant" else "user"
                    put(JSONObject().apply {
                        put("role", role)
                        put("content", msg.content.take(6000))
                    })
                }
            }

            val bodyJson = JSONObject().apply {
                put("model", cfg.model)
                put("messages", msgArr)
                put("temperature", temperature.coerceIn(0.0, 1.5))
                put("max_tokens", maxTokens.coerceIn(64, 4096))
            }.toString()

            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(bodyJson)
                writer.flush()
            }

            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val rawResp = stream?.use { inp ->
                val out = ByteArrayOutputStream()
                val buf = ByteArray(8192)
                var total = 0
                while (true) {
                    val r = inp.read(buf)
                    if (r <= 0) break
                    total += r
                    if (total > MAX_RESPONSE_BYTES) break
                    out.write(buf, 0, r)
                }
                out.toString(Charsets.UTF_8.name())
            }.orEmpty()

            if (code !in 200..299) {
                val errMsg = extractErrorMessage(rawResp, code)
                return Result.failure(IllegalStateException(errMsg))
            }

            val content = extractAssistantContent(rawResp)
                ?: return Result.failure(IllegalStateException("Provider returned an empty response."))

            val cleaned = cleanAiReply(content)
            val latency = (System.currentTimeMillis() - startMs).coerceAtLeast(1L)
            Result.success(OpenCodeReply(text = cleaned, model = cfg.model, latencyMs = latency))
        } catch (ex: Exception) {
            Result.failure(ex)
        } finally {
            conn?.disconnect()
        }
    }

    fun testConnection(context: Context): Result<Pair<Long, String>> {
        return chatCompletion(
            context = context,
            messages = listOf(OpenCodeChatMessage("user", "Reply with exactly: AbhyasOS OpenCode Connected")),
            systemPrompt = "Respond concisely in one line.",
            temperature = 0.0,
            maxTokens = 48
        ).map { it.latencyMs to it.text }
    }

    internal fun extractAssistantContent(rawJson: String): String? {
        val root = runCatching { JSONObject(rawJson) }.getOrNull() ?: return null
        val choices = root.optJSONArray("choices") ?: return null
        if (choices.length() == 0) return null
        val first = choices.optJSONObject(0) ?: return null
        val message = first.optJSONObject("message") ?: return null
        val rawContent = message.opt("content") ?: return null
        return when (rawContent) {
            is String -> rawContent.trim().takeIf { it.isNotEmpty() }
            is JSONArray -> {
                val sb = StringBuilder()
                for (i in 0 until rawContent.length()) {
                    val part = rawContent.optJSONObject(i)
                    val txt = part?.optString("text", "").orEmpty()
                    if (txt.isNotBlank()) {
                        if (sb.isNotEmpty()) sb.append('\n')
                        sb.append(txt)
                    }
                }
                sb.toString().trim().takeIf { it.isNotEmpty() }
            }
            else -> rawContent.toString().trim().takeIf { it.isNotEmpty() }
        }
    }

    internal fun extractErrorMessage(rawJson: String, httpCode: Int): String {
        val parsedMsg = runCatching {
            val root = JSONObject(rawJson)
            root.optJSONObject("error")?.optString("message").orEmpty()
                .ifBlank { root.optString("message", "") }
                .ifBlank { root.optString("error", "") }
        }.getOrDefault("")
        val clean = parsedMsg.trim().take(200)
        return when (httpCode) {
            401, 403 -> if (clean.isNotBlank()) "Auth failed ($httpCode): $clean" else "Invalid API key or unauthorized (HTTP $httpCode)."
            404 -> if (clean.isNotBlank()) "Endpoint/Model not found (404): $clean" else "Model or Base URL endpoint not found (HTTP 404)."
            429 -> if (clean.isNotBlank()) "Rate limit reached (429): $clean" else "API rate limit reached (HTTP 429). Try again shortly."
            else -> if (clean.isNotBlank()) "HTTP $httpCode: $clean" else "AI provider returned HTTP $httpCode."
        }
    }

    internal fun cleanAiReply(raw: String): String {
        // Strip internal <think>...</think> reasoning tags produced by reasoning models
        val withoutThink = raw.replace(Regex("<think>[\\s\\S]*?</think>", RegexOption.IGNORE_CASE), "")
        return OfflineAiTutorEngine.sanitizeTutorOutput(withoutThink)
    }
}
