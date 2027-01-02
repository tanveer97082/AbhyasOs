<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Support\Http;

/**
 * Stateless, SSRF-hardened BYO-API-Key OpenAI-compatible relay for the
 * Web AI Online Class (/ai-class). Allows providers without browser CORS
 * headers (such as opencode.ai/zen/v1) to work seamlessly from https://abhyasos.dpdns.org
 * without ever persisting or logging the user's API key on the server.
 */
final class OnlineClassController
{
    /** Exact HTTPS host allowlist to eliminate SSRF attack surface. */
    private const ALLOWED_HOSTS = [
        'opencode.ai',
        'openrouter.ai',
        'generativelanguage.googleapis.com',
        'api.openai.com',
        'api.groq.com',
        'api.mistral.ai',
        'api.deepseek.com',
        'api.together.xyz',
        'api.fireworks.ai',
    ];

    /**
     * POST /api/ai/opencode-chat
     * Expects Authorization: Bearer <user-api-key> header OR body.apiKey,
     * plus { baseUrl, model, messages, temperature?, maxTokens? }.
     * Neither apiKey nor prompts are logged or stored in database.
     */
    public function opencodeChat(): never
    {
        RateLimitMiddleware::check('ai_opencode', 30, 60);
        AuthMiddleware::requireUser();

        if (!function_exists('curl_init')) {
            Http::error('Server HTTP client extension is unavailable.', 503);
        }

        $body = Http::jsonBody(524288); // 512 KB cap
        $baseUrl = rtrim(Http::bodyString($body, 'baseUrl', 'https://opencode.ai/zen/v1'), '/');
        $model = trim(Http::bodyString($body, 'model', 'qwen3-coder'));
        $rawMessages = $body['messages'] ?? null;

        // Extract Bearer key from Authorization header first, falling back to body.apiKey.
        $authHeader = Http::header('Authorization');
        $apiKey = '';
        if (preg_match('/^\s*Bearer\s+(.+)\s*$/i', $authHeader, $m) === 1) {
            $apiKey = trim($m[1]);
        }
        if ($apiKey === '') {
            $apiKey = trim(Http::bodyString($body, 'apiKey', ''));
        }

        if ($apiKey === '' || strlen($apiKey) > 512) {
            Http::error('API key is required.', 400);
        }
        if ($model === '' || strlen($model) > 160) {
            Http::error('Model ID is required.', 422);
        }
        if (!is_array($rawMessages) || $rawMessages === []) {
            Http::error('Messages array cannot be empty.', 422);
        }

        $endpoint = self::buildValidatedEndpoint($baseUrl);
        if ($endpoint === null) {
            Http::error('Selected provider host is not in the server relay allowlist. Use a curated provider (OpenCode Zen, OpenRouter, Gemini, OpenAI, Groq) or a CORS-enabled HTTPS endpoint directly.', 422);
        }

        // Resolve DNS and block any private/reserved IPv4 or IPv6 addresses.
        $host = strtolower((string) parse_url($endpoint, PHP_URL_HOST));
        if (!self::resolvesOnlyPublicIps($host)) {
            Http::error('Provider host rejected by SSRF IP filter.', 403);
        }

        $messages = [];
        foreach (array_slice($rawMessages, -16) as $item) {
            if (!is_array($item)) {
                continue;
            }
            $role = strtolower(trim((string) ($item['role'] ?? 'user')));
            if (!in_array($role, ['system', 'user', 'assistant'], true)) {
                $role = 'user';
            }
            $content = trim((string) ($item['content'] ?? ''));
            if ($content === '') {
                continue;
            }
            $messages[] = [
                'role' => $role,
                'content' => function_exists('mb_substr') ? mb_substr($content, 0, 6000) : substr($content, 0, 6000),
            ];
        }
        if ($messages === []) {
            Http::error('No valid messages supplied.', 422);
        }

        $temperature = isset($body['temperature']) && is_numeric($body['temperature'])
            ? max(0.0, min(1.5, (float) $body['temperature']))
            : 0.35;
        $maxTokens = isset($body['maxTokens']) && is_numeric($body['maxTokens'])
            ? max(32, min(4096, (int) $body['maxTokens']))
            : 1200;

        $payload = json_encode([
            'model' => $model,
            'messages' => $messages,
            'temperature' => $temperature,
            'max_tokens' => $maxTokens,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        if ($payload === false) {
            Http::error('Failed to encode AI request payload.', 400);
        }

        $headers = [
            'Content-Type: application/json; charset=utf-8',
            'Accept: application/json',
            'Authorization: Bearer ' . $apiKey,
            'User-Agent: AbhyasOS-Web/1.0',
        ];
        if (str_contains($host, 'openrouter.ai')) {
            $headers[] = 'HTTP-Referer: https://abhyasos.dpdns.org';
            $headers[] = 'X-Title: AbhyasOS';
        }

        $ch = curl_init($endpoint);
        if ($ch === false) {
            Http::error('Unable to initialize outbound AI request.', 500);
        }
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => 12,
            CURLOPT_TIMEOUT => 45,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_HTTPHEADER => $headers,
        ]);

        $started = microtime(true);
        $raw = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if (!is_string($raw) || $curlErr !== '') {
            \App\Support\RequestLogger::log([], true, 'OnlineClass curl error: ' . $curlErr);
            Http::error('Upstream provider connection failed.', 502);
        }

        $decoded = json_decode($raw, true);
        if ($code < 200 || $code >= 300) {
            $upstreamMsg = '';
            if (is_array($decoded)) {
                $upstreamMsg = trim((string) (($decoded['error']['message'] ?? null) ?? ($decoded['message'] ?? '')));
            }
            $hint = $upstreamMsg !== '' ? $upstreamMsg : ('Upstream provider returned HTTP ' . $code . '.');
            Http::error($hint, ($code >= 400 && $code < 500) ? $code : 502);
        }

        $content = self::extractContent($decoded);
        if ($content === '') {
            Http::error('Provider returned an empty response.', 502);
        }

        // Strip internal <think>...</think> blocks cleanly.
        $cleaned = trim((string) preg_replace('#<think>[\s\S]*?</think>#i', '', $content));
        $latencyMs = max(1, (int) round((microtime(true) - $started) * 1000));

        Http::json([
            'ok' => true,
            'model' => $model,
            'reply' => $cleaned,
            'latencyMs' => $latencyMs,
        ]);
    }

    private static function buildValidatedEndpoint(string $baseUrl): ?string
    {
        $parts = parse_url($baseUrl);
        if (!is_array($parts)) {
            return null;
        }
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));
        if ($scheme !== 'https' || $host === '' || isset($parts['user']) || isset($parts['pass'])) {
            return null;
        }
        if (isset($parts['port']) && (int) $parts['port'] !== 443) {
            return null;
        }
        if (!in_array($host, self::ALLOWED_HOSTS, true)) {
            return null;
        }
        $clean = rtrim($baseUrl, '/');
        if (str_ends_with(strtolower($clean), '/chat/completions')) {
            return $clean;
        }
        return $clean . '/chat/completions';
    }

    private static function resolvesOnlyPublicIps(string $host): bool
    {
        if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
            return filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
        }
        $records = @dns_get_record($host, DNS_A | DNS_AAAA);
        if (!is_array($records) || $records === []) {
            $ipv4 = gethostbyname($host);
            if ($ipv4 === $host || filter_var($ipv4, FILTER_VALIDATE_IP) === false) {
                return false;
            }
            return filter_var($ipv4, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
        }
        foreach ($records as $rec) {
            $ip = (string) ($rec['ip'] ?? $rec['ipv6'] ?? '');
            if ($ip === '') {
                continue;
            }
            if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
                return false;
            }
        }
        return true;
    }

    /**
     * @param mixed $decoded
     */
    private static function extractContent(mixed $decoded): string
    {
        if (!is_array($decoded)) {
            return '';
        }
        $choices = $decoded['choices'] ?? null;
        if (!is_array($choices) || !isset($choices[0]) || !is_array($choices[0])) {
            return '';
        }
        $raw = $choices[0]['message']['content'] ?? null;
        if (is_string($raw)) {
            return trim($raw);
        }
        if (is_array($raw)) {
            $buf = [];
            foreach ($raw as $part) {
                if (is_array($part) && isset($part['text']) && is_string($part['text'])) {
                    $t = trim($part['text']);
                    if ($t !== '') {
                        $buf[] = $t;
                    }
                }
            }
            return implode("\n", $buf);
        }
        return '';
    }
}
