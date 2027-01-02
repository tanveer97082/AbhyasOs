<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;
use App\Support\UrlValidator;
use PDO;

/**
 * AI Console Controller (OpenCode / OpenAI-compatible + optional Gemini fallback).
 *
 * Security model:
 * - Global AI settings (used by cron & super_admin): strictly super_admin only.
 * - Personal AI settings (BYO API key): any signed-in user can store & use their own
 *   Base URL, API key, and model without ever seeing or touching the global key.
 * - API keys are NEVER returned in plaintext (only has_key + last-4 mask).
 */
final class AiController
{
    private const GLOBAL_KEY = 'ai_global_config';

    private const FREE_MODEL_PRESETS = [
        ['id' => 'deepseek/deepseek-r1:free', 'label' => 'DeepSeek R1 (Free)'],
        ['id' => 'meta-llama/llama-3.3-70b-instruct:free', 'label' => 'Llama 3.3 70B (Free)'],
        ['id' => 'google/gemini-2.0-flash-exp:free', 'label' => 'Gemini 2.0 Flash (Free)'],
        ['id' => 'qwen/qwen-2.5-72b-instruct:free', 'label' => 'Qwen 2.5 72B (Free)'],
        ['id' => 'mistralai/mistral-small-3.1-24b-instruct:free', 'label' => 'Mistral Small 3.1 (Free)'],
    ];

    /**
     * GET /api/admin/ai/settings
     */
    public function getSettings(): never
    {
        $user = AuthMiddleware::requireAuth();
        $isSuperAdmin = ($user['role'] ?? '') === 'super_admin';
        $pdo = Database::pdo();
        $this->ensurePersonalTable($pdo);

        $personal = $this->readPersonalConfig($pdo, (int) $user['id']);
        $response = [
            'ok' => true,
            'is_super_admin' => $isSuperAdmin,
            'presets' => self::FREE_MODEL_PRESETS,
            'personal' => $this->maskConfig($personal),
        ];

        if ($isSuperAdmin) {
            $response['global'] = $this->maskConfig($this->readGlobalConfig($pdo));
        }

        Http::json($response);
    }

    /**
     * POST /api/admin/ai/settings
     * Body: { scope: "personal"|"global", base_url, api_key?, gemini_api_key?, model, auto_publish? }
     */
    public function saveSettings(): never
    {
        $user = AuthMiddleware::requireAuth();
        $isSuperAdmin = ($user['role'] ?? '') === 'super_admin';
        $body = Http::jsonBody();
        $scope = strtolower(trim((string) ($body['scope'] ?? 'personal')));

        if ($scope === 'global' && !$isSuperAdmin) {
            Http::error('Only super_admin can update global AI settings.', 403);
        }

        $pdo = Database::pdo();
        $this->ensurePersonalTable($pdo);

        $existing = $scope === 'global'
            ? $this->readGlobalConfig($pdo)
            : $this->readPersonalConfig($pdo, (int) $user['id']);

        $baseUrlRaw = trim((string) ($body['base_url'] ?? ($existing['base_url'] ?? '')));
        $baseUrl = $baseUrlRaw !== '' ? UrlValidator::http($baseUrlRaw) : '';
        if ($baseUrlRaw !== '' && $baseUrl === '') {
            Http::error('Invalid Base URL. Must be a valid http/https URL.', 422);
        }

        $model = substr(trim((string) ($body['model'] ?? ($existing['model'] ?? ''))), 0, 140);
        $apiKeyInput = isset($body['api_key']) ? trim((string) $body['api_key']) : null;
        $geminiInput = isset($body['gemini_api_key']) ? trim((string) $body['gemini_api_key']) : null;

        $apiKey = $existing['api_key'] ?? '';
        if ($apiKeyInput !== null && $apiKeyInput !== '') {
            $apiKey = substr($apiKeyInput, 0, 300);
        } elseif (!empty($body['clear_api_key'])) {
            $apiKey = '';
        }

        $geminiKey = $existing['gemini_api_key'] ?? '';
        if ($geminiInput !== null && $geminiInput !== '') {
            $geminiKey = substr($geminiInput, 0, 300);
        } elseif (!empty($body['clear_gemini_api_key'])) {
            $geminiKey = '';
        }

        $config = [
            'base_url' => rtrim($baseUrl, '/'),
            'model' => $model,
            'api_key' => $apiKey,
            'gemini_api_key' => $geminiKey,
            'auto_publish' => !empty($body['auto_publish']),
            'updated_at' => gmdate('c'),
        ];

        if ($scope === 'global') {
            $this->writeGlobalConfig($pdo, $config, (int) $user['id']);
            AuditLogger::record($user, 'ai.global_settings_update', 'ai', 'global', [
                'base_url' => $config['base_url'],
                'model' => $config['model'],
                'has_key' => $config['api_key'] !== '',
                'has_gemini_key' => $config['gemini_api_key'] !== '',
                'auto_publish' => $config['auto_publish'],
            ], null, 'global');
        } else {
            $this->writePersonalConfig($pdo, (int) $user['id'], $config);
        }

        Http::json([
            'ok' => true,
            'scope' => $scope,
            'settings' => $this->maskConfig($config),
        ]);
    }

    /**
     * POST /api/admin/ai/run
     * Body: { prompt, system?, model?, scope?: "personal"|"global" }
     */
    public function runTask(): never
    {
        $user = AuthMiddleware::requireAuth();
        $isSuperAdmin = ($user['role'] ?? '') === 'super_admin';
        $body = Http::jsonBody();

        $prompt = trim((string) ($body['prompt'] ?? ''));
        if ($prompt === '') {
            Http::error('Prompt is required.', 422);
        }
        $prompt = substr($prompt, 0, 8000);
        $system = substr(trim((string) ($body['system'] ?? 'You are the AbhyasOS assistant for exam notices, news formatting, and admin operations.')), 0, 2000);

        $requestedScope = strtolower(trim((string) ($body['scope'] ?? ($isSuperAdmin ? 'global' : 'personal'))));
        if ($requestedScope === 'global' && !$isSuperAdmin) {
            $requestedScope = 'personal';
        }

        $pdo = Database::pdo();
        $this->ensurePersonalTable($pdo);

        $cfg = $requestedScope === 'global'
            ? $this->readGlobalConfig($pdo)
            : $this->readPersonalConfig($pdo, (int) $user['id']);

        $model = trim((string) ($body['model'] ?? ($cfg['model'] ?? '')));
        $baseUrl = rtrim(trim((string) ($cfg['base_url'] ?? '')), '/');
        $apiKey = trim((string) ($cfg['api_key'] ?? ''));
        $geminiKey = trim((string) ($cfg['gemini_api_key'] ?? ''));

        $resultText = null;
        $providerUsed = null;
        $error = null;

        if ($baseUrl !== '' && $apiKey !== '' && $model !== '') {
            [$resultText, $error] = $this->callOpenAiCompatible($baseUrl, $apiKey, $model, $system, $prompt);
            $providerUsed = 'openai_compatible:' . $model;
        }

        if ($resultText === null && $geminiKey !== '') {
            [$resultText, $gErr] = $this->callGemini($geminiKey, $system, $prompt);
            if ($resultText !== null) {
                $providerUsed = 'gemini';
                $error = null;
            } elseif ($error === null) {
                $error = $gErr;
            }
        }

        if ($resultText === null) {
            $msg = $error ?: 'No AI API key configured. Open AI Settings to add your OpenCode/OpenAI-compatible key (or optional Gemini key).';
            Http::error($msg, $error ? 502 : 422);
        }

        if ($isSuperAdmin) {
            AuditLogger::record($user, 'ai.run_task', 'ai', $requestedScope, [
                'provider' => $providerUsed,
                'prompt_len' => strlen($prompt),
            ], null, $providerUsed ?? '');
        }

        Http::json([
            'ok' => true,
            'scope' => $requestedScope,
            'provider' => $providerUsed,
            'output' => $resultText,
        ]);
    }

    /**
     * POST /api/admin/ai/cron-run (super_admin only)
     */
    public function triggerCron(): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $script = dirname(__DIR__, 2) . '/bin/cron-sync-exams.php';
        if (!is_file($script)) {
            Http::error('Cron sync script not found on server.', 404);
        }

        $phpBin = defined('PHP_BINARY') && PHP_BINARY !== '' ? PHP_BINARY : 'php';
        // Avoid calling php-fpm as CLI binary when running under FPM
        if (str_contains(basename($phpBin), 'fpm')) {
            $phpBin = 'php';
        }

        $cmd = escapeshellarg($phpBin) . ' ' . escapeshellarg($script) . ' 2>&1';
        $outputLines = [];
        $exitCode = 1;
        exec($cmd, $outputLines, $exitCode);

        $feedPath = dirname(__DIR__, 2) . '/public/uploads/latest_notifications.json';
        $count = 0;
        if (is_file($feedPath)) {
            $feed = json_decode((string) file_get_contents($feedPath), true);
            $count = is_array($feed['items'] ?? null) ? count($feed['items']) : 0;
        }

        AuditLogger::record($actor, 'ai.cron_run', 'cron', 'exams', [
            'exit_code' => $exitCode,
            'feed_count' => $count,
        ], null, 'manual trigger');

        Http::json([
            'ok' => $exitCode === 0,
            'exit_code' => $exitCode,
            'feed_count' => $count,
            'message' => $exitCode === 0 ? 'Cron completed successfully.' : 'Cron exited with non-zero status.',
        ], $exitCode === 0 ? 200 : 500);
    }

    /**
     * POST /api/admin/ai/publish-notice (super_admin only)
     * Body: { title, summary?, url?, target_exam?, category?, priority? }
     */
    public function publishPopupNotice(): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $body = Http::jsonBody();

        $title = substr(trim((string) ($body['title'] ?? '')), 0, 220);
        if ($title === '') {
            Http::error('Notice title is required.', 422);
        }
        $summary = substr(trim((string) ($body['summary'] ?? '')), 0, 400);
        $rawUrl = trim((string) ($body['url'] ?? ''));
        $url = $rawUrl !== '' ? UrlValidator::http($rawUrl) : 'https://abhyasos.dpdns.org/feeds';
        if ($rawUrl !== '' && $url === '') {
            Http::error('Invalid notice URL.', 422);
        }
        $targetExam = strtolower(trim((string) ($body['target_exam'] ?? 'all')));
        $category = strtolower(trim((string) ($body['category'] ?? 'exam_notice')));
        $priority = ($body['priority'] ?? 'normal') === 'high' ? 'high' : 'normal';

        $feedPath = dirname(__DIR__, 2) . '/public/uploads/latest_notifications.json';
        $items = [];
        if (is_file($feedPath)) {
            $decoded = json_decode((string) file_get_contents($feedPath), true);
            if (is_array($decoded['items'] ?? null)) {
                $items = $decoded['items'];
            }
        }

        $nowIso = gmdate('c');
        $newItem = [
            'id' => substr(hash('sha256', $title . '|' . $nowIso), 0, 16),
            'title' => $title,
            'summary' => $summary,
            'url' => $url,
            'source' => 'AbhyasOS Admin',
            'source_id' => 'admin-ai',
            'target_exam' => $targetExam ?: 'all',
            'category' => $category ?: 'exam_notice',
            'priority' => $priority,
            'created_at' => $nowIso,
        ];

        $merged = array_slice(array_merge([$newItem], $items), 0, 30);
        $feedDir = dirname($feedPath);
        if (!is_dir($feedDir) && !@mkdir($feedDir, 0755, true) && !is_dir($feedDir)) {
            Http::error('Unable to create notices directory.', 500);
        }
        $encoded = json_encode([
            'updated_at' => $nowIso,
            'count' => count($merged),
            'items' => $merged,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($encoded === false || !file_put_contents($feedPath, $encoded, LOCK_EX)) {
            Http::error('Failed to write notices feed.', 500);
        }

        AuditLogger::record($actor, 'ai.publish_notice', 'notice', $newItem['id'], $newItem, null, $title);

        Http::json([
            'ok' => true,
            'item' => $newItem,
            'count' => count($merged),
        ]);
    }

    /**
     * @return array{0: ?string, 1: ?string}
     */
    private function callOpenAiCompatible(string $baseUrl, string $apiKey, string $model, string $system, string $prompt): array
    {
        $endpoint = str_ends_with($baseUrl, '/chat/completions')
            ? $baseUrl
            : $baseUrl . '/chat/completions';

        $payload = json_encode([
            'model' => $model,
            'messages' => [
                ['role' => 'system', 'content' => $system],
                ['role' => 'user', 'content' => $prompt],
            ],
            'temperature' => 0.3,
        ]);

        $ch = curl_init($endpoint);
        if ($ch === false) {
            return [null, 'Failed to initialize HTTP client.'];
        }
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 45,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'Authorization: Bearer ' . $apiKey,
            ],
        ]);
        $raw = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if (!is_string($raw) || $code < 200 || $code >= 300) {
            return [null, "AI endpoint returned HTTP {$code}."];
        }
        $data = json_decode($raw, true);
        if (!is_array($data)) {
            return [null, 'Invalid AI response format.'];
        }
        $content = $data['choices'][0]['message']['content'] ?? null;
        if (!is_string($content) || trim($content) === '') {
            return [null, 'Empty response from AI provider.'];
        }
        return [trim($content), null];
    }

    /**
     * @return array{0: ?string, 1: ?string}
     */
    private function callGemini(string $apiKey, string $system, string $prompt): array
    {
        $endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' . rawurlencode($apiKey);
        $payload = json_encode([
            'systemInstruction' => ['parts' => [['text' => $system]]],
            'contents' => [['parts' => [['text' => $prompt]]]],
        ]);

        $ch = curl_init($endpoint);
        if ($ch === false) {
            return [null, 'Failed to initialize Gemini HTTP client.'];
        }
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 30,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        ]);
        $raw = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if (!is_string($raw) || $code < 200 || $code >= 300) {
            return [null, "Gemini endpoint returned HTTP {$code}."];
        }
        $data = json_decode($raw, true);
        if (!is_array($data)) {
            return [null, 'Invalid AI response format.'];
        }
        $text = $data['candidates'][0]['content']['parts'][0]['text'] ?? null;
        if (!is_string($text) || trim($text) === '') {
            return [null, 'Empty response from Gemini.'];
        }
        return [trim($text), null];
    }

    private function maskConfig(array $cfg): array
    {
        $key = (string) ($cfg['api_key'] ?? '');
        $gKey = (string) ($cfg['gemini_api_key'] ?? '');
        return [
            'base_url' => (string) ($cfg['base_url'] ?? ''),
            'model' => (string) ($cfg['model'] ?? ''),
            'has_key' => $key !== '',
            'key_mask' => $key !== '' ? '••••' . substr($key, -4) : '',
            'has_gemini_key' => $gKey !== '',
            'gemini_key_mask' => $gKey !== '' ? '••••' . substr($gKey, -4) : '',
            'auto_publish' => !empty($cfg['auto_publish']),
            'updated_at' => (string) ($cfg['updated_at'] ?? ''),
        ];
    }

    private function readGlobalConfig(PDO $pdo): array
    {
        $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
        $stmt->execute([':k' => self::GLOBAL_KEY]);
        $val = $stmt->fetchColumn();
        $decoded = is_string($val) ? json_decode($val, true) : null;
        if (!is_array($decoded)) {
            return [
                'base_url' => Env::get('OPENCODE_API_BASE_URL', ''),
                'model' => Env::get('OPENCODE_MODEL', ''),
                'api_key' => Env::get('OPENCODE_API_KEY', ''),
                'gemini_api_key' => Env::get('GEMINI_API_KEY', ''),
                'auto_publish' => Env::get('AI_AUTO_PUBLISH', '0') === '1',
                'updated_at' => '',
            ];
        }
        return $decoded;
    }

    private function writeGlobalConfig(PDO $pdo, array $config, int $userId): void
    {
        $json = json_encode($config, JSON_UNESCAPED_SLASHES);
        $driver = Database::driver();
        if ($driver === 'mysql') {
            $stmt = $pdo->prepare(
                'INSERT INTO site_settings (setting_key, setting_value, updated_by) VALUES (:k, :v, :u)
                 ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
            );
        } else {
            $stmt = $pdo->prepare(
                'INSERT INTO site_settings (setting_key, setting_value, updated_by) VALUES (:k, :v, :u)
                 ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_by = excluded.updated_by'
            );
        }
        $stmt->execute([':k' => self::GLOBAL_KEY, ':v' => $json, ':u' => $userId]);
    }

    private function ensurePersonalTable(PDO $pdo): void
    {
        if (Database::driver() === 'mysql') {
            $pdo->exec(
                'CREATE TABLE IF NOT EXISTS user_ai_settings (
                    user_id INT PRIMARY KEY,
                    config_json TEXT NOT NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
            );
        } else {
            $pdo->exec(
                'CREATE TABLE IF NOT EXISTS user_ai_settings (
                    user_id INTEGER PRIMARY KEY,
                    config_json TEXT NOT NULL,
                    updated_at TEXT
                )'
            );
        }
    }

    private function readPersonalConfig(PDO $pdo, int $userId): array
    {
        $stmt = $pdo->prepare('SELECT config_json FROM user_ai_settings WHERE user_id = :u LIMIT 1');
        $stmt->execute([':u' => $userId]);
        $val = $stmt->fetchColumn();
        $decoded = is_string($val) ? json_decode($val, true) : null;
        return is_array($decoded) ? $decoded : [];
    }

    private function writePersonalConfig(PDO $pdo, int $userId, array $config): void
    {
        $json = json_encode($config, JSON_UNESCAPED_SLASHES);
        if (Database::driver() === 'mysql') {
            $stmt = $pdo->prepare(
                'INSERT INTO user_ai_settings (user_id, config_json) VALUES (:u, :v)
                 ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)'
            );
        } else {
            $stmt = $pdo->prepare(
                'INSERT INTO user_ai_settings (user_id, config_json, updated_at) VALUES (:u, :v, :t)
                 ON CONFLICT(user_id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at'
            );
            $stmt->execute([':u' => $userId, ':v' => $json, ':t' => gmdate('c')]);
            return;
        }
        $stmt->execute([':u' => $userId, ':v' => $json]);
    }
}
